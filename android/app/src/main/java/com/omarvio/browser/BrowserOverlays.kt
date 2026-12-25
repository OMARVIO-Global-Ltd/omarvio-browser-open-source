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
import androidx.compose.foundation.horizontalScroll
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
import androidx.compose.ui.text.style.TextAlign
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

internal data class OmarvioUiPalette(
    val mode: String,
    val isLight: Boolean,
    val appBg: Color,
    val topBarBg: Color,
    val bottomBarBg: Color,
    val homeGradientTop: Color,
    val homeGradientMid: Color,
    val homeGradientBottom: Color,
    val sheetBg: Color,
    val cardBg: Color,
    val cardBgAlt: Color,
    val inputBg: Color,
    val activeBg: Color,
    val border: Color,
    val activeBorder: Color,
    val textPrimary: Color,
    val textSecondary: Color,
    val textMuted: Color,
    val accentCyan: Color,
    val accentTextOnCyan: Color,
    val accentBlue: Color,
    val accentGreen: Color,
    val accentGreenBg: Color,
    val accentGreenText: Color,
    val dangerBg: Color,
    val dangerBorder: Color,
    val dangerText: Color,
    val incognitoBg: Color,
    val incognitoBorder: Color,
    val incognitoText: Color,
    val badgeBg: Color,
    val badgeBorder: Color,
    val androidTopBarHex: String,
    val androidBottomBarHex: String,
    val androidPageBgHex: String
)

internal fun omarvioPalette(themeMode: String): OmarvioUiPalette {
    return when (AdBlockEngine.normalizeThemeMode(themeMode)) {
        "light" -> OmarvioUiPalette(
            mode = "light",
            isLight = true,
            appBg = Color(0xFFF8FAFC),
            topBarBg = Color(0xFFFFFFFF),
            bottomBarBg = Color(0xFFFFFFFF),
            homeGradientTop = Color(0xFFF8FAFC),
            homeGradientMid = Color(0xFFEFF6FF),
            homeGradientBottom = Color(0xFFF1F5F9),
            sheetBg = Color(0xFFFFFFFF),
            cardBg = Color(0xFFF1F5F9),
            cardBgAlt = Color(0xFFE2E8F0),
            inputBg = Color(0xFFF1F5F9),
            activeBg = Color(0xFFE0F2FE),
            border = Color(0xFFCBD5E1),
            activeBorder = Color(0xFF0284C7),
            textPrimary = Color(0xFF0F172A),
            textSecondary = Color(0xFF334155),
            textMuted = Color(0xFF64748B),
            accentCyan = Color(0xFF0284C7),
            accentTextOnCyan = Color(0xFFFFFFFF),
            accentBlue = Color(0xFF2563EB),
            accentGreen = Color(0xFF059669),
            accentGreenBg = Color(0xFFD1FAE5),
            accentGreenText = Color(0xFF065F46),
            dangerBg = Color(0xFFFFE4E6),
            dangerBorder = Color(0xFFF43F5E),
            dangerText = Color(0xFFBE123C),
            incognitoBg = Color(0xFFF3E8FF),
            incognitoBorder = Color(0xFF9333EA),
            incognitoText = Color(0xFF6B21A8),
            badgeBg = Color(0xFFF1F5F9),
            badgeBorder = Color(0xFFCBD5E1),
            androidTopBarHex = "#FFFFFF",
            androidBottomBarHex = "#FFFFFF",
            androidPageBgHex = "#F8FAFC"
        )
        "oled" -> OmarvioUiPalette(
            mode = "oled",
            isLight = false,
            appBg = Color(0xFF000000),
            topBarBg = Color(0xFF000000),
            bottomBarBg = Color(0xFF000000),
            homeGradientTop = Color(0xFF000000),
            homeGradientMid = Color(0xFF030508),
            homeGradientBottom = Color(0xFF000000),
            sheetBg = Color(0xFF050505),
            cardBg = Color(0xFF0F0F12),
            cardBgAlt = Color(0xFF141418),
            inputBg = Color(0xFF09090B),
            activeBg = Color(0xFF0C1E33),
            border = Color(0xFF262629),
            activeBorder = Color(0xFF38BDF8),
            textPrimary = Color(0xFFF8FAFC),
            textSecondary = Color(0xFFE2E8F0),
            textMuted = Color(0xFF94A3B8),
            accentCyan = Color(0xFF38BDF8),
            accentTextOnCyan = Color(0xFF020B14),
            accentBlue = Color(0xFF2563EB),
            accentGreen = Color(0xFF34D399),
            accentGreenBg = Color(0xFF053B2C),
            accentGreenText = Color(0xFFA7F3D0),
            dangerBg = Color(0xFF2A090F),
            dangerBorder = Color(0xFFFB7185),
            dangerText = Color(0xFFFDA4AF),
            incognitoBg = Color(0xFF1E0845),
            incognitoBorder = Color(0xFFA855F7),
            incognitoText = Color(0xFFE9D5FF),
            badgeBg = Color(0xFF111114),
            badgeBorder = Color(0xFF2D2D33),
            androidTopBarHex = "#000000",
            androidBottomBarHex = "#000000",
            androidPageBgHex = "#000000"
        )
        else -> OmarvioUiPalette(
            mode = "dark",
            isLight = false,
            appBg = Color(0xFF060913),
            topBarBg = Color(0xFF18191C),
            bottomBarBg = Color(0xFF0B1329),
            homeGradientTop = Color(0xFF070B16),
            homeGradientMid = Color(0xFF0A1124),
            homeGradientBottom = Color(0xFF050811),
            sheetBg = Color(0xFF18191C),
            cardBg = Color(0xFF24262B),
            cardBgAlt = Color(0xFF202227),
            inputBg = Color(0xFF0B0F1A),
            activeBg = Color(0xFF14223B),
            border = Color(0xFF3C4043),
            activeBorder = Color(0xFF38BDF8),
            textPrimary = Color(0xFFFFFFFF),
            textSecondary = Color(0xFFE2E8F0),
            textMuted = Color(0xFF9AA0A6),
            accentCyan = Color(0xFF38BDF8),
            accentTextOnCyan = Color(0xFF04101E),
            accentBlue = Color(0xFF2563EB),
            accentGreen = Color(0xFF34D399),
            accentGreenBg = Color(0xFF064E3B),
            accentGreenText = Color(0xFFA7F3D0),
            dangerBg = Color(0xFF3B1219),
            dangerBorder = Color(0xFFFB7185),
            dangerText = Color(0xFFFDA4AF),
            incognitoBg = Color(0xFF2E1065),
            incognitoBorder = Color(0xFFA855F7),
            incognitoText = Color(0xFFE9D5FF),
            badgeBg = Color(0xFF1E293B),
            badgeBorder = Color(0xFF475569),
            androidTopBarHex = "#18191C",
            androidBottomBarHex = "#0B1329",
            androidPageBgHex = "#070913"
        )
    }
}

@Composable
internal fun rememberAnimatedOmarvioPalette(themeMode: String): OmarvioUiPalette {
    val normalized = AdBlockEngine.normalizeThemeMode(themeMode)
    return remember(normalized) { omarvioPalette(normalized) }
}


@Composable
internal fun ChromeOverflowMenuOverlay(
    themeMode: String = AdBlockEngine.themeMode,
    isHomeVisible: Boolean,
    canGoBack: Boolean,
    canGoForward: Boolean,
    isCurrentBookmarked: Boolean,
    downloadsCount: Int,
    tabsCount: Int,
    activeEngineLabel: String,
    showReaderModal: Boolean,
    tapToReadEnabled: Boolean,
    isDesktopMode: Boolean,
    adBlockEnabled: Boolean,
    blockedCount: Int,
    canInstallPwa: Boolean = true,
    splitScreenActive: Boolean,
    installedVersion: String,
    onDismiss: () -> Unit,
    onBack: () -> Unit,
    onForward: () -> Unit,
    onToggleBookmark: () -> Unit,
    onOpenDownloads: () -> Unit,
    onReload: () -> Unit,
    onNewTab: (Boolean) -> Unit,
    onOpenHistory: () -> Unit,
    onClearData: () -> Unit,
    onOpenBookmarks: () -> Unit,
    onOpenTabs: () -> Unit,
    onOpenEngineModal: () -> Unit,
    onToggleTranslateBar: () -> Unit,
    onStartReadAloud: () -> Unit,
    onToggleTapToRead: () -> Unit,
    onToggleReaderMode: () -> Unit,
    onAddToHomeScreen: () -> Unit,
    onSaveOfflineMht: () -> Unit,
    onExportPdf: () -> Unit,
    onOpenFindBar: () -> Unit,
    onToggleDesktopMode: () -> Unit,
    onToggleSplitScreen: () -> Unit,
    onOpenMiniWindow: () -> Unit,
    onOpenTrackerRadar: () -> Unit,
    onOpenAppSuite: () -> Unit,
    onOpenQrScanner: () -> Unit = {},
    onOpenInstalledPwas: () -> Unit = {},
    onOpenPowerTools: () -> Unit = {},
    onOpenLinkClinic: () -> Unit = {},
    onOpenSiteControls: () -> Unit = {},
    onOpenLocalDoc: () -> Unit = {},
    onOpenDocsTab: (String) -> Unit = {},
    onOpenSettings: () -> Unit,
    onOpenAiAssistant: () -> Unit,
    onCheckAppUpdate: () -> Unit,
    onOpenWebHub: () -> Unit
) {
    val p = rememberAnimatedOmarvioPalette(themeMode)
    val locale = rememberActiveAppLocale()
    val screenHeightDp = LocalConfiguration.current.screenHeightDp
    val maxMenuHeight = (screenHeightDp * 0.82f).coerceIn(280f, 640f).dp
    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(usePlatformDefaultWidth = false, decorFitsSystemWindows = false)
    ) {
    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(Color.Black.copy(alpha = if (p.isLight) 0.28f else 0.45f))
            .clickable { onDismiss() },
        contentAlignment = Alignment.TopEnd
    ) {
        Column(
            modifier = Modifier
                .statusBarsPadding()
                .navigationBarsPadding()
                .padding(top = 8.dp, end = 10.dp, bottom = 12.dp)
                .width(292.dp)
                .heightIn(max = maxMenuHeight)
                .clip(RoundedCornerShape(18.dp))
                .background(p.sheetBg)
                .border(1.dp, p.border, RoundedCornerShape(18.dp))
                .clickable(enabled = false) {}
                .verticalScroll(rememberScrollState())
                .padding(top = 6.dp, bottom = 10.dp)
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 8.dp, vertical = 6.dp),
                horizontalArrangement = Arrangement.SpaceEvenly,
                verticalAlignment = Alignment.CenterVertically
            ) {
                IconButton(onClick = { onDismiss(); onBack() }) {
                    Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back", tint = p.textPrimary)
                }
                IconButton(onClick = { onDismiss(); onForward() }, enabled = canGoForward) {
                    Icon(
                        Icons.AutoMirrored.Filled.ArrowForward,
                        contentDescription = "Forward",
                        tint = if (canGoForward) p.textPrimary else p.textMuted.copy(alpha = 0.45f)
                    )
                }
                IconButton(onClick = { onToggleBookmark(); onDismiss() }) {
                    Icon(
                        if (isCurrentBookmarked) Icons.Default.Star else Icons.Default.StarBorder,
                        contentDescription = "Bookmark",
                        tint = if (isCurrentBookmarked) Color(0xFFF59E0B) else p.textPrimary
                    )
                }
                IconButton(onClick = { onDismiss(); onOpenDownloads() }) {
                    Icon(Icons.Default.Download, contentDescription = "Downloads", tint = p.textPrimary)
                }
                IconButton(onClick = { onDismiss(); onReload() }) {
                    Icon(Icons.Default.Refresh, contentDescription = "Reload", tint = p.textPrimary)
                }
            }

            HorizontalDivider(color = p.border)

            ChromeMenuRow(Icons.Default.Add, locale.t("menu_new_tab"), p) { onDismiss(); onNewTab(false) }
            ChromeMenuRow(Icons.Default.VisibilityOff, locale.t("menu_incognito_tab"), p) { onDismiss(); onNewTab(true) }

            HorizontalDivider(color = p.border)

            ChromeMenuRow(Icons.Default.History, locale.t("history"), p) { onDismiss(); onOpenHistory() }
            ChromeMenuRow(Icons.Default.Delete, locale.t("menu_delete_data"), p) { onDismiss(); onClearData() }
            ChromeMenuRow(Icons.Default.Download, "${locale.t("downloads")} ($downloadsCount)", p) { onDismiss(); onOpenDownloads() }
            ChromeMenuRow(Icons.Default.Bookmark, locale.t("bookmarks"), p) { onDismiss(); onOpenBookmarks() }
            ChromeMenuRow(Icons.Default.Layers, "${locale.t("menu_tabs")} ($tabsCount)", p) { onDismiss(); onOpenTabs() }

            HorizontalDivider(color = p.border)

            ChromeMenuRow(Icons.Default.Search, "${locale.t("menu_search_engine")} ($activeEngineLabel)", p) { onDismiss(); onOpenEngineModal() }
            ChromeMenuRow(Icons.Default.Translate, "${locale.t("menu_language")} · ${AppI18n.optionLabel(AppI18n.currentOption(locale.preference))}", p) { onDismiss(); onOpenSettings() }
            if (!isHomeVisible) {
                ChromeMenuRow(Icons.Default.Translate, locale.t("menu_translate"), p) { onDismiss(); onToggleTranslateBar() }
                ChromeMenuRow(
                    icon = Icons.Default.RecordVoiceOver,
                    label = if (tapToReadEnabled) {
                        if (locale.isBangla) "ভয়েস রিডার (চালু)  ✓" else "Voice Reader (ON)  ✓"
                    } else {
                        if (locale.isBangla) "ভয়েস রিডার (টাচ করে শুনুন)" else "Voice Reader (Tap to read)"
                    },
                    palette = p
                ) { onDismiss(); onToggleTapToRead() }
                ChromeMenuRow(
                    icon = Icons.Default.MenuBook,
                    label = if (showReaderModal) locale.t("menu_reader_exit") else locale.t("menu_reader_enter"),
                    palette = p
                ) { onDismiss(); onToggleReaderMode() }
                if (canInstallPwa) {
                    ChromeMenuRow(Icons.Default.AddToHomeScreen, locale.t("menu_add_pwa"), p) { onDismiss(); onAddToHomeScreen() }
                }
                ChromeMenuRow(Icons.Default.SaveAlt, locale.t("menu_save_mht"), p) { onDismiss(); onSaveOfflineMht() }
                ChromeMenuRow(Icons.Default.Download, locale.t("menu_export_pdf"), p) { onDismiss(); onExportPdf() }
                ChromeMenuRow(Icons.Default.Laptop, locale.t("menu_mini_window"), p) { onDismiss(); onOpenMiniWindow() }
            }
            ChromeMenuRow(
                icon = Icons.Default.Splitscreen,
                label = if (splitScreenActive) "${locale.t("menu_split_exit")} ✓" else locale.t("menu_split_enter"),
                palette = p
            ) { onDismiss(); onToggleSplitScreen() }
            ChromeMenuRow(Icons.Default.FindInPage, locale.t("menu_find"), p) { onDismiss(); onOpenFindBar() }
            ChromeMenuRow(
                icon = Icons.Default.Laptop,
                label = if (isDesktopMode) "${locale.t("menu_desktop_site")}  ✓" else locale.t("menu_desktop_site"),
                palette = p
            ) { onDismiss(); onToggleDesktopMode() }
            ChromeMenuRow(
                icon = Icons.Default.Shield,
                label = if (adBlockEnabled) "${locale.t("menu_tracker_radar")} ($blockedCount ${locale.t("menu_blocked")})" else "${locale.t("menu_tracker_radar")} (${locale.t("menu_paused")})",
                palette = p
            ) { onDismiss(); onOpenTrackerRadar() }
            ChromeMenuRow(Icons.Default.QrCodeScanner, locale.t("menu_qr_scanner"), p) { onDismiss(); onOpenQrScanner() }
            ChromeMenuRow(Icons.Default.Tune, locale.t("menu_power_tools"), p) { onDismiss(); onOpenPowerTools() }
            ChromeMenuRow(Icons.Default.Link, locale.t("menu_link_clinic"), p) { onDismiss(); onOpenLinkClinic() }
            ChromeMenuRow(Icons.Default.Build, locale.t("menu_site_controls"), p) { onDismiss(); onOpenSiteControls() }
            ChromeMenuRow(Icons.Default.Description, locale.t("menu_open_doc"), p) { onDismiss(); onOpenLocalDoc() }
            ChromeMenuRow(Icons.Default.AddToHomeScreen, locale.t("menu_installed_pwas"), p) { onDismiss(); onOpenInstalledPwas() }
            ChromeMenuRow(Icons.Default.Apps, locale.t("menu_apps_suite"), p) { onDismiss(); onOpenAppSuite() }

            HorizontalDivider(color = p.border)

            ChromeMenuRow(Icons.Default.AutoAwesome, locale.t("menu_ai_assistant"), p) { onDismiss(); onOpenAiAssistant() }
            ChromeMenuRow(Icons.Default.MenuBook, locale.t("menu_user_guide"), p) { onDismiss(); onOpenDocsTab("guide") }
            ChromeMenuRow(Icons.Default.PrivacyTip, locale.t("menu_privacy_terms"), p) { onDismiss(); onOpenDocsTab("privacy") }
            ChromeMenuRow(Icons.Default.SystemUpdate, "${locale.t("menu_check_update")} (v$installedVersion)", p) { onDismiss(); onCheckAppUpdate() }
            ChromeMenuRow(Icons.Default.Settings, locale.t("menu_settings"), p) { onDismiss(); onOpenSettings() }
            ChromeMenuRow(Icons.Default.Public, locale.t("menu_web_hub"), p) { onDismiss(); onOpenWebHub() }
        }
    }
    }
}

@Composable
internal fun SearchEngineSelectorDialog(
    engines: List<NativeSearchEngine>,
    selectedEngineId: String,
    themeMode: String = AdBlockEngine.themeMode,
    onSelect: (String) -> Unit,
    onDismiss: () -> Unit
) {
    val p = rememberAnimatedOmarvioPalette(themeMode)
    val locale = rememberActiveAppLocale()
    Dialog(onDismissRequest = onDismiss) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(24.dp))
                .background(p.sheetBg)
                .border(1.dp, p.border, RoundedCornerShape(24.dp))
                .padding(16.dp)
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                IconButton(onClick = onDismiss, modifier = Modifier.size(34.dp)) {
                    Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back", tint = p.textPrimary)
                }
                Spacer(modifier = Modifier.width(6.dp))
                Column {
                    Text(locale.t("engine_title"), color = p.textPrimary, fontWeight = FontWeight.Bold, fontSize = 17.sp)
                    Text(locale.t("engine_sub"), color = p.textMuted, fontSize = 11.sp)
                }
            }

            Spacer(modifier = Modifier.height(12.dp))

            LazyColumn(modifier = Modifier.heightIn(max = 380.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                items(engines) { eng ->
                    val selected = eng.id == selectedEngineId
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(16.dp))
                            .background(if (selected) p.activeBg else p.cardBg)
                            .border(
                                1.dp,
                                if (selected) p.activeBorder else p.border,
                                RoundedCornerShape(16.dp)
                            )
                            .clickable { onSelect(eng.id) }
                            .padding(horizontal = 14.dp, vertical = 12.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f)) {
                            val logoRes = brandLogoResId(eng.id)
                            if (logoRes != null) {
                                Box(
                                    modifier = Modifier
                                        .size(38.dp)
                                        .clip(CircleShape)
                                        .background(if (eng.id == "omarvio") Color.White else Color.Transparent),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Image(
                                        painter = painterResource(id = logoRes),
                                        contentDescription = eng.label,
                                        modifier = Modifier.fillMaxSize().clip(CircleShape),
                                        contentScale = ContentScale.Fit
                                    )
                                }
                            } else {
                                Box(
                                    modifier = Modifier.size(38.dp).clip(CircleShape).background(eng.badgeColor),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Text(eng.label.take(1), color = Color.White, fontWeight = FontWeight.ExtraBold, fontSize = 15.sp)
                                }
                            }
                            Spacer(modifier = Modifier.width(12.dp))
                            Column {
                                val titleLine = if (eng.id != "omarvio" && eng.badge.isNotBlank()) "${eng.label} · ${eng.badge}" else eng.label
                                Text(titleLine, color = p.textPrimary, fontWeight = FontWeight.SemiBold, fontSize = 14.sp)
                                Text(eng.subtitle, color = p.textMuted, fontSize = 11.sp)
                            }
                        }
                        Icon(
                            imageVector = if (selected) Icons.Default.CheckCircle else Icons.Default.RadioButtonUnchecked,
                            contentDescription = null,
                            tint = if (selected) p.accentCyan else p.textMuted.copy(alpha = 0.6f)
                        )
                    }
                }
            }

            Spacer(modifier = Modifier.height(12.dp))
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.End) {
                Button(
                    onClick = onDismiss,
                    colors = ButtonDefaults.buttonColors(containerColor = p.accentCyan)
                ) {
                    val isBnBtn = rememberActiveAppLocale().isBangla
                    Text(if (isBnBtn) "ঠিক আছে" else "OK", color = p.accentTextOnCyan, fontWeight = FontWeight.Bold)
                }
            }
        }
    }
}

@Composable
internal fun TabSwitcherDialog(
    prefs: SharedPreferences,
    tabs: List<BrowserTabState>,
    activeTabIndex: Int,
    tabThumbnails: Map<String, Bitmap> = emptyMap(),
    themeMode: String = AdBlockEngine.themeMode,
    onDismiss: () -> Unit,
    onCreateTab: (Boolean) -> Unit,
    onSwitchTab: (Int) -> Unit,
    onCloseTab: (Int) -> Unit
) {
    val p = rememberAnimatedOmarvioPalette(themeMode)
    var viewMode by remember {
        mutableStateOf(
            when (prefs.getString("omarvio_tab_view_mode", "grid")) {
                "list" -> "list"
                "cards" -> "cards"
                else -> "grid"
            }
        )
    }
    var tabSearchQuery by remember { mutableStateOf("") }
    val cleanQuery = tabSearchQuery.trim()
    val filteredEntries = remember(tabs.size, tabs.map { "${it.id}|${it.title}|${it.url}|${it.isSleeping}" }, cleanQuery) {
        tabs.mapIndexed { idx, tab -> idx to tab }.filter { (_, tab) ->
            cleanQuery.isEmpty() ||
                tab.title.contains(cleanQuery, ignoreCase = true) ||
                tab.url.contains(cleanQuery, ignoreCase = true)
        }
    }

    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(usePlatformDefaultWidth = false, decorFitsSystemWindows = false)
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .background(p.appBg)
                .statusBarsPadding()
                .navigationBarsPadding()
                .padding(horizontal = 14.dp, vertical = 10.dp)
        ) {
            // Chrome-Style Top Action Bar (+ New Tab, Tab Count, Incognito, Close)
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Row(
                        modifier = Modifier
                            .clip(RoundedCornerShape(20.dp))
                            .background(p.accentCyan)
                            .clickable { onDismiss(); onCreateTab(false) }
                            .padding(horizontal = 12.dp, vertical = 7.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        Icon(Icons.Default.Add, contentDescription = "New Tab", tint = p.accentTextOnCyan, modifier = Modifier.size(16.dp))
                        Text(
                            text = "New tab",
                            color = p.accentTextOnCyan,
                            fontWeight = FontWeight.Bold,
                            fontSize = 12.5.sp
                        )
                    }
                    Row(
                        modifier = Modifier
                            .clip(RoundedCornerShape(20.dp))
                            .background(p.incognitoBg)
                            .border(1.dp, p.incognitoBorder.copy(alpha = 0.55f), RoundedCornerShape(20.dp))
                            .clickable { onDismiss(); onCreateTab(true) }
                            .padding(horizontal = 11.dp, vertical = 7.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        Icon(Icons.Default.VisibilityOff, contentDescription = "Incognito Tab", tint = p.incognitoText, modifier = Modifier.size(14.dp))
                        Text(
                            text = "Incognito",
                            color = p.incognitoText,
                            fontWeight = FontWeight.Bold,
                            fontSize = 12.sp
                        )
                    }
                }
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Box(
                        modifier = Modifier
                            .size(30.dp)
                            .clip(RoundedCornerShape(8.dp))
                            .background(p.badgeBg)
                            .border(1.5.dp, p.badgeBorder, RoundedCornerShape(8.dp)),
                        contentAlignment = Alignment.Center
                    ) {
                        Text(
                            text = "${tabs.size}",
                            color = p.textPrimary,
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Bold
                        )
                    }
                    IconButton(
                        onClick = onDismiss,
                        modifier = Modifier
                            .size(34.dp)
                            .clip(CircleShape)
                            .background(p.cardBg)
                    ) {
                        Icon(Icons.Default.Close, contentDescription = "Close Tabs View", tint = p.textPrimary, modifier = Modifier.size(18.dp))
                    }
                }
            }

            Spacer(modifier = Modifier.height(10.dp))

            // Chrome-Style Tab Search Bar
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(42.dp)
                    .clip(RoundedCornerShape(21.dp))
                    .background(p.inputBg)
                    .border(1.dp, p.border, RoundedCornerShape(21.dp))
                    .padding(horizontal = 12.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Icon(Icons.Default.Search, contentDescription = "Search tabs", tint = p.textMuted, modifier = Modifier.size(17.dp))
                Spacer(modifier = Modifier.width(8.dp))
                BasicTextField(
                    value = tabSearchQuery,
                    onValueChange = { tabSearchQuery = it },
                    singleLine = true,
                    textStyle = TextStyle(color = p.textPrimary, fontSize = 13.sp),
                    cursorBrush = SolidColor(p.accentCyan),
                    modifier = Modifier.weight(1f),
                    decorationBox = { inner ->
                        if (tabSearchQuery.isEmpty()) {
                            Text(
                                text = "Search your tabs (${tabs.size})...",
                                color = p.textMuted,
                                fontSize = 13.sp,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                        inner()
                    }
                )
                if (tabSearchQuery.isNotEmpty()) {
                    IconButton(onClick = { tabSearchQuery = "" }, modifier = Modifier.size(26.dp)) {
                        Icon(Icons.Default.Close, contentDescription = "Clear search", tint = p.textMuted, modifier = Modifier.size(15.dp))
                    }
                }
            }

            Spacer(modifier = Modifier.height(10.dp))

            // 3-Mode Tab Layout Selector (Grid / Cards / Compact)
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(10.dp))
                    .background(p.cardBg)
                    .border(1.dp, p.border, RoundedCornerShape(10.dp))
                    .padding(3.dp),
                horizontalArrangement = Arrangement.spacedBy(4.dp)
            ) {
                listOf(
                    "grid" to "Grid",
                    "cards" to "Cards",
                    "list" to "Compact"
                ).forEach { (id, label) ->
                    val selected = viewMode == id
                    Box(
                        modifier = Modifier
                            .weight(1f)
                            .clip(RoundedCornerShape(8.dp))
                            .background(if (selected) p.accentCyan else Color.Transparent)
                            .clickable {
                                viewMode = id
                                prefs.edit().putString("omarvio_tab_view_mode", id).apply()
                            }
                            .padding(vertical = 6.dp),
                        contentAlignment = Alignment.Center
                    ) {
                        Text(
                            text = label,
                            color = if (selected) p.accentTextOnCyan else p.textSecondary,
                            fontSize = 11.sp,
                            fontWeight = FontWeight.Bold,
                            maxLines = 1
                        )
                    }
                }
            }

            Spacer(modifier = Modifier.height(10.dp))

            if (filteredEntries.isEmpty()) {
                Box(
                    modifier = Modifier
                        .weight(1f)
                        .fillMaxWidth(),
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        text = "কোনো মিল থাকা ট্যাব পাওয়া যায়নি",
                        color = p.textMuted,
                        fontSize = 13.sp
                    )
                }
            } else {
                when (viewMode) {
                    "grid" -> {
                        val rows = filteredEntries.chunked(2)
                        LazyColumn(
                            modifier = Modifier
                                .weight(1f)
                                .fillMaxWidth(),
                            verticalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            items(rows) { pair ->
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                                ) {
                                    pair.forEach { (idx, tab) ->
                                        val isActive = idx == activeTabIndex
                                        val thumb = tabThumbnails[tab.id]?.takeIf { !it.isRecycled }
                                        val thumbImage = remember(thumb) { thumb?.asImageBitmap() }
                                        val hostLabel = remember(tab.url) {
                                            if (tab.url.isBlank()) "omarvio://home"
                                            else try { Uri.parse(tab.url).host?.removePrefix("www.") ?: tab.url } catch (_: Exception) { tab.url }
                                        }
                                        Column(
                                            modifier = Modifier
                                                .weight(1f)
                                                .clip(RoundedCornerShape(16.dp))
                                                .background(if (isActive) p.activeBg else p.cardBg)
                                                .border(
                                                    width = if (isActive) 2.dp else 1.dp,
                                                    color = when {
                                                        isActive -> p.accentCyan
                                                        tab.isIncognito -> p.incognitoBorder.copy(alpha = 0.6f)
                                                        else -> p.border
                                                    },
                                                    shape = RoundedCornerShape(16.dp)
                                                )
                                                .clickable { onDismiss(); onSwitchTab(idx) }
                                        ) {
                                            // Card Header Row
                                            Row(
                                                modifier = Modifier
                                                    .fillMaxWidth()
                                                    .background(
                                                        when {
                                                            tab.isIncognito -> p.incognitoBg
                                                            isActive -> p.activeBg
                                                            else -> p.cardBgAlt
                                                        }
                                                    )
                                                    .padding(start = 10.dp, end = 6.dp, top = 7.dp, bottom = 7.dp),
                                                horizontalArrangement = Arrangement.SpaceBetween,
                                                verticalAlignment = Alignment.CenterVertically
                                            ) {
                                                Icon(
                                                    imageVector = if (tab.isIncognito) Icons.Default.VisibilityOff else Icons.Default.Public,
                                                    contentDescription = null,
                                                    tint = when {
                                                        tab.isIncognito -> p.incognitoText
                                                        isActive -> p.accentCyan
                                                        else -> p.textMuted
                                                    },
                                                    modifier = Modifier.size(13.dp)
                                                )
                                                Spacer(modifier = Modifier.width(6.dp))
                                                Text(
                                                    text = tab.title.ifBlank { "New Tab" },
                                                    color = p.textPrimary,
                                                    fontWeight = FontWeight.Bold,
                                                    fontSize = 11.5.sp,
                                                    maxLines = 1,
                                                    overflow = TextOverflow.Ellipsis,
                                                    modifier = Modifier.weight(1f).padding(end = 4.dp)
                                                )
                                                IconButton(onClick = { onCloseTab(idx) }, modifier = Modifier.size(22.dp)) {
                                                    Icon(Icons.Default.Close, contentDescription = "Close Tab", tint = p.textMuted, modifier = Modifier.size(14.dp))
                                                }
                                            }
                                            // Live WebView Thumbnail or Clean Home/Status Preview
                                            Box(
                                                modifier = Modifier
                                                    .fillMaxWidth()
                                                    .height(142.dp)
                                                    .background(if (tab.isIncognito) p.incognitoBg.copy(alpha = 0.6f) else p.inputBg),
                                                contentAlignment = Alignment.Center
                                            ) {
                                                if (thumbImage != null && tab.url.isNotBlank()) {
                                                    Image(
                                                        bitmap = thumbImage,
                                                        contentDescription = tab.title,
                                                        modifier = Modifier.fillMaxSize(),
                                                        contentScale = ContentScale.Crop
                                                    )
                                                } else {
                                                    Column(
                                                        horizontalAlignment = Alignment.CenterHorizontally,
                                                        verticalArrangement = Arrangement.Center,
                                                        modifier = Modifier.padding(12.dp)
                                                    ) {
                                                        Box(
                                                            modifier = Modifier
                                                                .size(40.dp)
                                                                .clip(CircleShape)
                                                                .background(if (tab.isIncognito) p.incognitoBg else p.cardBgAlt)
                                                                .border(1.dp, p.border, CircleShape),
                                                            contentAlignment = Alignment.Center
                                                        ) {
                                                            Icon(
                                                                imageVector = if (tab.isIncognito) Icons.Default.VisibilityOff else Icons.Default.Public,
                                                                contentDescription = null,
                                                                tint = if (tab.isIncognito) p.incognitoText else p.accentCyan,
                                                                modifier = Modifier.size(20.dp)
                                                            )
                                                        }
                                                        Spacer(modifier = Modifier.height(6.dp))
                                                        Text(
                                                            text = if (tab.url.isBlank()) "OMARVIO Home" else hostLabel,
                                                            color = p.textSecondary,
                                                            fontSize = 11.sp,
                                                            fontWeight = FontWeight.SemiBold,
                                                            maxLines = 1,
                                                            overflow = TextOverflow.Ellipsis
                                                        )
                                                    }
                                                }
                                                if (tab.isSleeping) {
                                                    Text(
                                                        text = "💤 Sleeping",
                                                        color = Color.White,
                                                        fontSize = 9.5.sp,
                                                        fontWeight = FontWeight.Bold,
                                                        modifier = Modifier
                                                            .align(Alignment.BottomStart)
                                                            .padding(6.dp)
                                                            .clip(RoundedCornerShape(6.dp))
                                                            .background(Color.Black.copy(alpha = 0.72f))
                                                            .padding(horizontal = 6.dp, vertical = 2.dp)
                                                    )
                                                } else if (isActive) {
                                                    Text(
                                                        text = "Active",
                                                        color = p.accentTextOnCyan,
                                                        fontSize = 9.5.sp,
                                                        fontWeight = FontWeight.Bold,
                                                        modifier = Modifier
                                                            .align(Alignment.BottomEnd)
                                                            .padding(6.dp)
                                                            .clip(RoundedCornerShape(6.dp))
                                                            .background(p.accentCyan)
                                                            .padding(horizontal = 6.dp, vertical = 2.dp)
                                                    )
                                                }
                                            }
                                            // Footer Host Caption
                                            Text(
                                                text = hostLabel,
                                                color = if (isActive) p.accentCyan else p.textMuted,
                                                fontSize = 10.sp,
                                                maxLines = 1,
                                                overflow = TextOverflow.Ellipsis,
                                                modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp)
                                            )
                                        }
                                    }
                                    if (pair.size == 1) {
                                        Spacer(modifier = Modifier.weight(1f))
                                    }
                                }
                            }
                        }
                    }
                    "cards" -> {
                        LazyColumn(
                            modifier = Modifier
                                .weight(1f)
                                .fillMaxWidth(),
                            verticalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            items(filteredEntries.size) { itemIdx ->
                                val (idx, tab) = filteredEntries[itemIdx]
                                val isActive = idx == activeTabIndex
                                Column(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .clip(RoundedCornerShape(14.dp))
                                        .background(if (isActive) p.activeBg else p.cardBg)
                                        .border(
                                            width = if (isActive) 1.5.dp else 1.dp,
                                            color = if (isActive) p.activeBorder else p.border,
                                            shape = RoundedCornerShape(14.dp)
                                        )
                                        .clickable { onDismiss(); onSwitchTab(idx) }
                                ) {
                                    Row(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .background(if (isActive) p.activeBg else p.cardBgAlt)
                                            .padding(horizontal = 12.dp, vertical = 8.dp),
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.SpaceBetween
                                    ) {
                                        Text(
                                            text = (if (tab.isIncognito) "[Incognito] " else "") + tab.title,
                                            color = p.textPrimary,
                                            fontWeight = FontWeight.Bold,
                                            fontSize = 12.5.sp,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis,
                                            modifier = Modifier.weight(1f).padding(end = 8.dp)
                                        )
                                        IconButton(onClick = { onCloseTab(idx) }, modifier = Modifier.size(26.dp)) {
                                            Icon(Icons.Default.Close, contentDescription = "Close Tab", tint = p.textMuted, modifier = Modifier.size(16.dp))
                                        }
                                    }
                                    Column(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .padding(horizontal = 12.dp, vertical = 9.dp),
                                        verticalArrangement = Arrangement.spacedBy(3.dp)
                                    ) {
                                        Text(
                                            text = if (tab.url.isNotBlank()) tab.url else "omarvio://home",
                                            color = if (tab.isSleeping) p.accentGreen else p.textMuted,
                                            fontSize = 11.sp,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis
                                        )
                                        Text(
                                            text = when {
                                                tab.isSleeping -> "Sleeping Tab · RAM Saved"
                                                isActive -> "Active Tab"
                                                tab.savedWebViewState != null -> "Saved State · Tap to Switch"
                                                else -> "Tap to Switch"
                                            },
                                            color = if (isActive) p.accentCyan else p.textMuted,
                                            fontSize = 10.sp,
                                            fontWeight = FontWeight.SemiBold
                                        )
                                    }
                                }
                            }
                        }
                    }
                    else -> {
                        LazyColumn(
                            modifier = Modifier
                                .weight(1f)
                                .fillMaxWidth(),
                            verticalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            items(filteredEntries.size) { itemIdx ->
                                val (idx, tab) = filteredEntries[itemIdx]
                                val isActive = idx == activeTabIndex
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .heightIn(min = 52.dp)
                                        .clip(RoundedCornerShape(12.dp))
                                        .background(if (isActive) p.activeBg else p.cardBg)
                                        .border(
                                            width = if (isActive) 1.5.dp else 1.dp,
                                            color = if (isActive) p.activeBorder else p.border,
                                            shape = RoundedCornerShape(12.dp)
                                        )
                                        .clickable { onDismiss(); onSwitchTab(idx) }
                                        .padding(horizontal = 10.dp, vertical = 7.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.SpaceBetween
                                ) {
                                    Box(
                                        modifier = Modifier
                                            .size(28.dp)
                                            .clip(CircleShape)
                                            .background(if (tab.isIncognito) p.incognitoBg else p.cardBgAlt),
                                        contentAlignment = Alignment.Center
                                    ) {
                                        Icon(
                                            imageVector = if (tab.isIncognito) Icons.Default.VisibilityOff else Icons.Default.Public,
                                            contentDescription = null,
                                            tint = when {
                                                tab.isIncognito -> p.incognitoText
                                                isActive -> p.accentCyan
                                                else -> p.textMuted
                                            },
                                            modifier = Modifier.size(15.dp)
                                        )
                                    }
                                    Spacer(modifier = Modifier.width(10.dp))
                                    Column(modifier = Modifier.weight(1f).padding(end = 6.dp)) {
                                        Text(
                                            text = tab.title.ifBlank { "New Tab" },
                                            color = p.textPrimary,
                                            fontSize = 12.5.sp,
                                            fontWeight = if (isActive) FontWeight.Bold else FontWeight.SemiBold,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis
                                        )
                                        val subLine = when {
                                            tab.isSleeping -> "Sleeping · ${tab.url.ifBlank { "Home" }}"
                                            tab.url.isNotBlank() -> tab.url
                                            else -> "omarvio://home"
                                        }
                                        Text(
                                            text = subLine,
                                            color = if (isActive) p.accentCyan else p.textMuted,
                                            fontSize = 10.5.sp,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis
                                        )
                                    }
                                    IconButton(onClick = { onCloseTab(idx) }, modifier = Modifier.size(30.dp)) {
                                        Icon(Icons.Default.Close, contentDescription = "Close Tab", tint = p.textMuted, modifier = Modifier.size(16.dp))
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
internal fun DownloadsHubDialog(
    downloadsRecords: List<DownloadRecord>,
    themeMode: String = AdBlockEngine.themeMode,
    onDismiss: () -> Unit,
    onOpenDownloadRecord: (DownloadRecord) -> Unit,
    onShareDownloadRecord: (DownloadRecord) -> Unit,
    onDeleteDownloadRecord: (DownloadRecord) -> Unit
) {
    val p = rememberAnimatedOmarvioPalette(themeMode)
    val locale = rememberActiveAppLocale()
    val isBn = locale.isBangla
    var selectedCategory by remember { mutableStateOf("all") }
    val filteredRecords = remember(downloadsRecords, selectedCategory) {
        if (selectedCategory == "all") {
            downloadsRecords
        } else {
            downloadsRecords.filter { item ->
                val isApk = item.category == "apk" || item.title.endsWith(".apk", true)
                val cat = when {
                    isApk -> "apk"
                    item.category == "audio" || item.mimeType.startsWith("audio/") -> "audio"
                    item.category == "video" || item.mimeType.startsWith("video/") -> "video"
                    item.category == "image" || item.mimeType.startsWith("image/") -> "image"
                    else -> "doc"
                }
                cat == selectedCategory
            }
        }
    }
    val categoryTabs = remember(isBn) {
        if (isBn) {
            listOf(
                "all" to "সব",
                "audio" to "গান/অডিও",
                "video" to "ভিডিও",
                "doc" to "PDF ও ডক",
                "image" to "ছবি",
                "apk" to "APK"
            )
        } else {
            listOf(
                "all" to "All",
                "audio" to "Audio",
                "video" to "Video",
                "doc" to "PDF & Docs",
                "image" to "Images",
                "apk" to "APK"
            )
        }
    }
    Dialog(onDismissRequest = onDismiss) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(max = 620.dp)
                .clip(RoundedCornerShape(22.dp))
                .background(p.sheetBg)
                .border(1.dp, p.border, RoundedCornerShape(22.dp))
                .padding(16.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f)) {
                    Icon(Icons.Default.Download, contentDescription = null, tint = p.accentGreen, modifier = Modifier.size(22.dp))
                    Spacer(modifier = Modifier.width(8.dp))
                    Column {
                        Text(
                            if (isBn) "ওমারভিও ডাউনলোড (${downloadsRecords.size})" else "Omarvio Downloads (${downloadsRecords.size})",
                            color = p.textPrimary,
                            fontWeight = FontWeight.Bold,
                            fontSize = 16.sp
                        )
                        Text(
                            if (isBn) "একই ফোল্ডার: Downloads/OMARVIO" else "Unified Folder: Downloads/OMARVIO",
                            color = p.accentCyan,
                            fontSize = 11.sp,
                            fontWeight = FontWeight.Medium
                        )
                    }
                }
                IconButton(onClick = onDismiss, modifier = Modifier.size(32.dp)) {
                    Icon(Icons.Default.Close, contentDescription = "Close", tint = p.textMuted)
                }
            }

            Spacer(modifier = Modifier.height(10.dp))

            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                categoryTabs.forEach { (key, label) ->
                    val active = selectedCategory == key
                    Text(
                        text = label,
                        color = if (active) p.accentTextOnCyan else p.textSecondary,
                        fontSize = 11.sp,
                        fontWeight = if (active) FontWeight.Bold else FontWeight.Medium,
                        modifier = Modifier
                            .clip(RoundedCornerShape(10.dp))
                            .background(if (active) p.accentCyan else p.cardBg)
                            .border(1.dp, if (active) p.accentCyan else p.border, RoundedCornerShape(10.dp))
                            .clickable { selectedCategory = key }
                            .padding(horizontal = 10.dp, vertical = 6.dp)
                    )
                }
            }

            Spacer(modifier = Modifier.height(10.dp))

            if (filteredRecords.isEmpty()) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(p.cardBg)
                        .padding(vertical = 28.dp, horizontal = 16.dp),
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        if (isBn) {
                            "এই ক্যাটাগরিতে এখনো কোনো ফাইল নেই। সব PDF, গান, ভিডিও, ছবি, অফলাইন পেজ ও APK একই Downloads/OMARVIO ফোল্ডারে জমা থাকবে।"
                        } else {
                            "No files in this category yet. All PDFs, audio/songs, videos, images, offline pages & APKs are saved together in Downloads/OMARVIO."
                        },
                        color = p.textMuted,
                        fontSize = 12.sp
                    )
                }
            } else {
                val fmt = remember { SimpleDateFormat("dd MMM, HH:mm", Locale.getDefault()) }
                LazyColumn(
                    modifier = Modifier.weight(1f, fill = false).heightIn(max = 390.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    items(filteredRecords, key = { it.id }) { item ->
                        val isApk = item.category == "apk" || item.title.endsWith(".apk", true)
                        val isAudio = item.category == "audio" || item.mimeType.startsWith("audio/")
                        val isVideo = item.category == "video" || item.mimeType.startsWith("video/")
                        val isImage = item.category == "image" || item.mimeType.startsWith("image/")
                        val badgeLabel = when {
                            isApk -> "APK"
                            isAudio -> "AUDIO"
                            isVideo -> "VIDEO"
                            isImage -> "IMG"
                            item.title.endsWith(".pdf", true) -> "PDF"
                            item.title.endsWith(".mht", true) -> "MHT"
                            else -> "DOC"
                        }
                        val openLabel = when {
                            isApk -> if (isBn) "ইনস্টল করুন" else "Install"
                            isAudio || isVideo -> if (isBn) "চালান" else "Play"
                            isImage -> if (isBn) "দেখুন" else "View"
                            else -> if (isBn) "পড়ুন" else "Open"
                        }
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(14.dp))
                                .background(p.cardBg)
                                .border(
                                    1.dp,
                                    if (isApk) p.accentGreen.copy(alpha = 0.55f) else p.border,
                                    RoundedCornerShape(14.dp)
                                )
                                .padding(12.dp)
                        ) {
                            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween, modifier = Modifier.fillMaxWidth()) {
                                Text(
                                    text = item.title,
                                    color = p.textPrimary,
                                    fontWeight = FontWeight.SemiBold,
                                    fontSize = 13.sp,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                    modifier = Modifier.weight(1f).padding(end = 6.dp)
                                )
                                Text(
                                    text = badgeLabel,
                                    color = if (isApk) p.accentGreenText else p.accentCyan,
                                    fontSize = 10.sp,
                                    fontWeight = FontWeight.Bold,
                                    modifier = Modifier
                                        .clip(RoundedCornerShape(6.dp))
                                        .background(if (isApk) p.accentGreenBg else p.cardBgAlt)
                                        .padding(horizontal = 6.dp, vertical = 2.dp)
                                )
                            }
                            Spacer(modifier = Modifier.height(3.dp))
                            Text(
                                text = "${fmt.format(Date(item.timestamp))} · ${item.status.uppercase()} · OMARVIO/",
                                color = p.textMuted,
                                fontSize = 11.sp
                            )
                            Spacer(modifier = Modifier.height(8.dp))
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                Text(
                                    text = openLabel,
                                    color = p.accentTextOnCyan,
                                    fontSize = 11.sp,
                                    fontWeight = FontWeight.Bold,
                                    modifier = Modifier
                                        .clip(RoundedCornerShape(8.dp))
                                        .background(if (isApk) p.accentGreen else p.accentCyan)
                                        .clickable { onOpenDownloadRecord(item) }
                                        .padding(horizontal = 10.dp, vertical = 5.dp)
                                )
                                Text(
                                    text = if (isBn) "শেয়ার" else "Share",
                                    color = p.textPrimary,
                                    fontSize = 11.sp,
                                    fontWeight = FontWeight.SemiBold,
                                    modifier = Modifier
                                        .clip(RoundedCornerShape(8.dp))
                                        .background(p.cardBgAlt)
                                        .clickable { onShareDownloadRecord(item) }
                                        .padding(horizontal = 10.dp, vertical = 5.dp)
                                )
                                Text(
                                    text = if (isBn) "মুছুন" else "Delete",
                                    color = p.dangerText,
                                    fontSize = 11.sp,
                                    fontWeight = FontWeight.SemiBold,
                                    modifier = Modifier
                                        .clip(RoundedCornerShape(8.dp))
                                        .background(p.dangerBg)
                                        .clickable { onDeleteDownloadRecord(item) }
                                        .padding(horizontal = 10.dp, vertical = 5.dp)
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
internal fun HttpsOnlyWarningDialog(
    warn: HttpsOnlyWarningState,
    themeMode: String = AdBlockEngine.themeMode,
    onDismiss: () -> Unit,
    onGoBackToSafety: () -> Unit,
    onContinueHttp: (String) -> Unit
) {
    val p = rememberAnimatedOmarvioPalette(themeMode)
    val isBn = rememberActiveAppLocale().isBangla
    Dialog(onDismissRequest = onDismiss) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(24.dp))
                .background(p.sheetBg)
                .border(1.dp, p.dangerBorder.copy(alpha = 0.7f), RoundedCornerShape(24.dp))
                .padding(18.dp)
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Box(
                    modifier = Modifier.size(42.dp).clip(CircleShape).background(p.dangerBg),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(Icons.Default.Warning, contentDescription = null, tint = p.dangerBorder, modifier = Modifier.size(22.dp))
                }
                Spacer(modifier = Modifier.width(12.dp))
                Column {
                    Text(if (isBn) "HTTPS-Only সতর্কতা" else "HTTPS-Only Mode Warning", color = p.textPrimary, fontWeight = FontWeight.Bold, fontSize = 16.sp)
                    Text(if (isBn) "নিরাপদ এনক্রিপ্টেড সংযোগ পাওয়া যায়নি" else "Secure encrypted connection unavailable", color = p.dangerText, fontSize = 11.sp)
                }
            }

            Spacer(modifier = Modifier.height(12.dp))
            Text(text = warn.reason, color = p.textSecondary, fontSize = 12.sp, lineHeight = 17.sp)
            Spacer(modifier = Modifier.height(8.dp))
            Text(
                text = warn.httpsUrl,
                color = p.dangerText,
                fontSize = 11.sp,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis
            )
            Spacer(modifier = Modifier.height(16.dp))

            Button(
                onClick = onGoBackToSafety,
                colors = ButtonDefaults.buttonColors(containerColor = p.accentGreen),
                modifier = Modifier.fillMaxWidth()
            ) {
                Text(if (isBn) "নিরাপদ স্থানে ফিরে যান" else "Go Back to Safety", color = p.accentTextOnCyan, fontWeight = FontWeight.Bold, fontSize = 12.sp)
            }
            Spacer(modifier = Modifier.height(8.dp))
            OutlinedButton(
                onClick = { onContinueHttp(warn.httpUrl) },
                modifier = Modifier.fillMaxWidth()
            ) {
                Text(if (isBn) "তবুও HTTP সাইটে যান" else "Continue to HTTP Anyway", color = p.dangerText, fontSize = 12.sp)
            }
        }
    }
}

@Composable
internal fun VaultPinDialogs(
    showPinUnlockDialog: Boolean,
    pinEntryInput: String,
    onPinEntryChange: (String) -> Unit,
    onDismissUnlock: () -> Unit,
    onSubmitUnlock: () -> Unit,
    showSetPinDialog: Boolean,
    newPinInput: String,
    onNewPinChange: (String) -> Unit,
    onDismissSetPin: () -> Unit,
    onSaveNewPin: () -> Unit,
    themeMode: String = AdBlockEngine.themeMode
) {
    val p = rememberAnimatedOmarvioPalette(themeMode)
    val isBn = rememberActiveAppLocale().isBangla
    if (showPinUnlockDialog) {
        Dialog(onDismissRequest = onDismissUnlock) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(22.dp))
                    .background(p.sheetBg)
                    .border(1.dp, p.activeBorder.copy(alpha = 0.55f), RoundedCornerShape(22.dp))
                    .padding(18.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Text("OMARVIO Vault PIN", color = p.textPrimary, fontWeight = FontWeight.Bold, fontSize = 16.sp)
                Text(if (isBn) "লক করা অংশ খুলতে আপনার গোপন PIN লিখুন" else "Enter your secret PIN to unlock", color = p.textMuted, fontSize = 12.sp)
                OutlinedTextField(
                    value = pinEntryInput,
                    onValueChange = { if (it.length <= 8) onPinEntryChange(it) },
                    singleLine = true,
                    visualTransformation = PasswordVisualTransformation(),
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword),
                    placeholder = { Text(if (isBn) "৪+ সংখ্যার PIN" else "4+ digit PIN") },
                    modifier = Modifier.fillMaxWidth()
                )
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.End) {
                    TextButton(onClick = onDismissUnlock) {
                        Text(if (isBn) "বাতিল" else "Cancel", color = p.textMuted)
                    }
                    Spacer(modifier = Modifier.width(8.dp))
                    Button(onClick = onSubmitUnlock) {
                        Text(if (isBn) "আনলক" else "Unlock")
                    }
                }
            }
        }
    }

    if (showSetPinDialog) {
        Dialog(onDismissRequest = onDismissSetPin) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(22.dp))
                    .background(p.sheetBg)
                    .border(1.dp, p.accentGreen.copy(alpha = 0.55f), RoundedCornerShape(22.dp))
                    .padding(18.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Text(if (isBn) "নতুন Vault PIN সেট করুন" else "Set New Vault PIN", color = p.textPrimary, fontWeight = FontWeight.Bold, fontSize = 16.sp)
                Text(
                    if (isBn) "বায়োমেট্রিক না থাকলে বা বিকল্প হিসেবে এই ৪-৮ সংখ্যার PIN ব্যবহার হবে।"
                    else "This 4–8 digit PIN is used as a backup when biometrics are unavailable.",
                    color = p.textMuted, fontSize = 12.sp
                )
                OutlinedTextField(
                    value = newPinInput,
                    onValueChange = { if (it.length <= 8) onNewPinChange(it) },
                    singleLine = true,
                    visualTransformation = PasswordVisualTransformation(),
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword),
                    placeholder = { Text(if (isBn) "কমপক্ষে ৪ সংখ্যার PIN" else "At least 4-digit PIN") },
                    modifier = Modifier.fillMaxWidth()
                )
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.End) {
                    TextButton(onClick = onDismissSetPin) {
                        Text(if (isBn) "বাতিল" else "Cancel", color = p.textMuted)
                    }
                    Spacer(modifier = Modifier.width(8.dp))
                    Button(onClick = onSaveNewPin) {
                        Text(if (isBn) "সেভ করুন" else "Save")
                    }
                }
            }
        }
    }
}

@Composable
internal fun ReadingModeDialog(
    readerTitle: String,
    readerContent: String,
    readerTheme: Int,
    readerFontSize: Int,
    isTtsSpeaking: Boolean,
    coroutineScope: CoroutineScope,
    onUpdateTranslated: (String, String) -> Unit,
    onChangeTheme: (Int) -> Unit,
    onChangeFontSize: (Int) -> Unit,
    onToggleSpeak: () -> Unit,
    onDismiss: () -> Unit,
    themeMode: String = AdBlockEngine.themeMode
) {
    val context = LocalContext.current
    val p = rememberAnimatedOmarvioPalette(themeMode)
    val readerBg = when (readerTheme) {
        1 -> Color(0xFFF6EFDE)
        2 -> Color(0xFFFAFAFA)
        else -> if (p.mode == "oled") Color(0xFF000000) else Color(0xFF0B0F19)
    }
    val readerFg = when (readerTheme) {
        1 -> Color(0xFF3D3122)
        2 -> Color(0xFF1E293B)
        else -> Color(0xFFE2E8F0)
    }
    Dialog(onDismissRequest = onDismiss) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .fillMaxHeight(0.9f)
                .clip(RoundedCornerShape(22.dp))
                .background(readerBg)
                .border(1.dp, p.border, RoundedCornerShape(22.dp))
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(p.topBarBg)
                    .padding(horizontal = 12.dp, vertical = 8.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    Icon(Icons.Default.MenuBook, contentDescription = null, tint = p.accentCyan, modifier = Modifier.size(18.dp))
                    Text("Reading Mode", color = p.textPrimary, fontWeight = FontWeight.Bold, fontSize = 13.sp)
                }
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    IconButton(
                        onClick = {
                            val cm = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                            cm.setPrimaryClip(ClipData.newPlainText("OMARVIO Reader", "$readerTitle\n\n$readerContent"))
                            Toast.makeText(context, "📋 সম্পূর্ণ লেখা কপি করা হয়েছে", Toast.LENGTH_SHORT).show()
                        },
                        modifier = Modifier.size(28.dp)
                    ) {
                        Icon(
                            Icons.Default.ContentCopy,
                            contentDescription = "Copy",
                            tint = p.accentCyan,
                            modifier = Modifier.size(16.dp)
                        )
                    }
                    IconButton(onClick = onToggleSpeak, modifier = Modifier.size(28.dp)) {
                        Icon(
                            if (isTtsSpeaking) Icons.Default.Stop else Icons.Default.RecordVoiceOver,
                            contentDescription = "Read Aloud",
                            tint = if (isTtsSpeaking) p.dangerText else p.accentGreen,
                            modifier = Modifier.size(18.dp)
                        )
                    }
                    IconButton(
                        onClick = {
                            coroutineScope.launch {
                                val targetLang = resolvePreferredTranslateTargetLang("")
                                val langLabel = translateLangDisplayName(targetLang)
                                Toast.makeText(
                                    context,
                                    if (isBanglaDeviceLocale()) "$langLabel ভাষায় অনুবাদ হচ্ছে..." else "Translating to $langLabel...",
                                    Toast.LENGTH_SHORT
                                ).show()
                                val (trTitle, trBody) = withContext(Dispatchers.IO) {
                                    (translateTextViaGtx(readerTitle, targetLang) ?: readerTitle) to
                                        (translateTextViaGtx(readerContent, targetLang) ?: readerContent)
                                }
                                onUpdateTranslated(trTitle, trBody)
                            }
                        },
                        modifier = Modifier.size(28.dp)
                    ) {
                        Icon(Icons.Default.Translate, contentDescription = "Translate Reader", tint = p.accentCyan, modifier = Modifier.size(17.dp))
                    }
                    listOf(0 to Color(0xFF0F172A), 1 to Color(0xFFF6EFDE), 2 to Color.White).forEach { (id, swatch) ->
                        Box(
                            modifier = Modifier
                                .size(18.dp)
                                .clip(CircleShape)
                                .background(swatch)
                                .border(if (readerTheme == id) 2.dp else 1.dp, if (readerTheme == id) p.accentCyan else p.border, CircleShape)
                                .clickable { onChangeTheme(id) }
                        )
                    }
                    Text(
                        "A−",
                        color = p.textPrimary,
                        fontSize = 12.sp,
                        modifier = Modifier.clickable { onChangeFontSize((readerFontSize - 2).coerceAtLeast(13)) }.padding(3.dp)
                    )
                    Text(
                        "A+",
                        color = p.textPrimary,
                        fontSize = 12.sp,
                        modifier = Modifier.clickable { onChangeFontSize((readerFontSize + 2).coerceAtMost(24)) }.padding(3.dp)
                    )
                    IconButton(onClick = onDismiss, modifier = Modifier.size(28.dp)) {
                        Icon(Icons.Default.Close, contentDescription = "Close", tint = p.textMuted, modifier = Modifier.size(18.dp))
                    }
                }
            }

            SelectionContainer {
                Column(
                    modifier = Modifier
                        .weight(1f)
                        .verticalScroll(rememberScrollState())
                        .padding(18.dp)
                ) {
                    Text(
                        text = readerTitle,
                        color = readerFg,
                        fontSize = (readerFontSize + 4).sp,
                        fontWeight = FontWeight.Bold,
                        lineHeight = (readerFontSize + 10).sp
                    )
                    Spacer(modifier = Modifier.height(12.dp))
                    HorizontalDivider(color = readerFg.copy(alpha = 0.18f))
                    Spacer(modifier = Modifier.height(14.dp))
                    Text(
                        text = readerContent,
                        color = readerFg.copy(alpha = 0.92f),
                        fontSize = readerFontSize.sp,
                        lineHeight = (readerFontSize + 9).sp
                    )
                }
            }
        }
    }
}

// AiAssistantDialog moved to modular file NativeAiAssistantDialog.kt

@Composable
internal fun NativeBrowserSettingsDialog(
    prefs: SharedPreferences,
    coroutineScope: CoroutineScope,
    installedVersion: String,
    installedVersionCode: Int,
    themeMode: String,
    energySaverEnabled: Boolean,
    tabs: List<BrowserTabState>,
    activeTabIndex: Int,
    blockedCount: Int,
    adBlockEnabled: Boolean,
    blockThirdPartyCookies: Boolean,
    doNotTrackEnabled: Boolean,
    stripReferrerEnabled: Boolean,
    webrtcShieldEnabled: Boolean,
    cookieRejecterEnabled: Boolean,
    chameleonEnabled: Boolean,
    httpsOnlyMode: Boolean,
    localNetworkShieldEnabled: Boolean = true,
    cnameShieldEnabled: Boolean = true,
    sensorBatterySpoofEnabled: Boolean = true,
    ultrasonicBlockEnabled: Boolean = true,
    metadataStripperEnabled: Boolean = true,
    promptSanitizerEnabled: Boolean = true,
    brandPhishingGuardEnabled: Boolean = true,
    activeDeceptionEnabled: Boolean = true,
    behavioralJitterEnabled: Boolean = true,
    decoyTrafficEnabled: Boolean = false,
    antiAdblockDefuserEnabled: Boolean = true,
    bounceTrackingEvictionEnabled: Boolean = true,
    offscreenWebglShieldEnabled: Boolean = true,
    hardwareScreenNormEnabled: Boolean = true,
    blockThirdPartyScriptsGlobal: Boolean = false,
    easyListEnabled: Boolean,
    easyPrivacyEnabled: Boolean,
    privacyBadgerEnabled: Boolean,
    peterLoweEnabled: Boolean,
    malwarePhishingEnabled: Boolean,
    annoyancesEnabled: Boolean,
    adguardListEnabled: Boolean = true,
    regionalListEnabled: Boolean = true,
    saveHistory: Boolean,
    dynamicFilterStatus: String,
    isSyncingFilterLists: Boolean,
    vaultLockEnabled: Boolean,
    vaultPinCode: String,
    allowedHttpHostsList: List<String>,
    activeEngine: NativeSearchEngine,
    isDesktopMode: Boolean,
    isJsEnabled: Boolean,
    forceDarkWeb: Boolean,
    textZoomPercent: Int,
    desktopZoomPercent: Int = 100,
    backgroundMediaPipEnabled: Boolean = true,
    backgroundPlayMode: String = if (backgroundMediaPipEnabled) "pip" else "audio",
    doHMode: String = AdBlockEngine.doHMode,
    customDoHInput: String = AdBlockEngine.customDoHInput,
    downloadsCount: Int,
    onDismiss: () -> Unit,
    onThemeModeChange: (String) -> Unit,
    onCheckRemoteUpdate: () -> Unit,
    onToggleEnergySaver: (Boolean) -> Unit,
    onSleepAllBackgroundTabs: () -> Unit,
    onSleepTabAt: (Int) -> Unit,
    onCloseTabAt: (Int) -> Unit,
    onAdBlockChange: (Boolean) -> Unit,
    onBlockCookiesChange: (Boolean) -> Unit,
    onDntChange: (Boolean) -> Unit,
    onStripReferrerChange: (Boolean) -> Unit,
    onWebrtcShieldChange: (Boolean) -> Unit,
    onCookieRejecterChange: (Boolean) -> Unit,
    onChameleonChange: (Boolean) -> Unit,
    onHttpsOnlyChange: (Boolean) -> Unit,
    onLocalNetworkShieldChange: (Boolean) -> Unit = {},
    onCnameShieldChange: (Boolean) -> Unit = {},
    onSensorBatterySpoofChange: (Boolean) -> Unit = {},
    onUltrasonicBlockChange: (Boolean) -> Unit = {},
    onMetadataStripperChange: (Boolean) -> Unit = {},
    onPromptSanitizerChange: (Boolean) -> Unit = {},
    onBrandPhishingGuardChange: (Boolean) -> Unit = {},
    onActiveDeceptionChange: (Boolean) -> Unit = {},
    onBehavioralJitterChange: (Boolean) -> Unit = {},
    onDecoyTrafficChange: (Boolean) -> Unit = {},
    onAntiAdblockDefuserChange: (Boolean) -> Unit = {},
    onBounceTrackingEvictionChange: (Boolean) -> Unit = {},
    onOffscreenWebglShieldChange: (Boolean) -> Unit = {},
    onHardwareScreenNormChange: (Boolean) -> Unit = {},
    onBlockThirdPartyScriptsGlobalChange: (Boolean) -> Unit = {},
    onEasyListChange: (Boolean) -> Unit,
    onEasyPrivacyChange: (Boolean) -> Unit,
    onPrivacyBadgerChange: (Boolean) -> Unit,
    onPeterLoweChange: (Boolean) -> Unit,
    onMalwareChange: (Boolean) -> Unit,
    onAnnoyancesChange: (Boolean) -> Unit,
    onAdguardListChange: (Boolean) -> Unit = {},
    onRegionalListChange: (Boolean) -> Unit = {},
    onSaveHistoryChange: (Boolean) -> Unit,
    onSyncFilterListsChange: (Boolean, String?) -> Unit,
    onVaultToggle: (Boolean) -> Unit,
    onRequestSetPin: () -> Unit,
    onUpdateAllowedHttpHosts: (List<String>) -> Unit,
    onOpenEngineModal: () -> Unit,
    onToggleDesktopMode: (Boolean) -> Unit,
    onJsChange: (Boolean) -> Unit,
    onForceDarkChange: (Boolean) -> Unit,
    onTextZoomChange: (Int) -> Unit,
    onDesktopZoomChange: (Int) -> Unit = {},
    onBackgroundMediaPipChange: (Boolean) -> Unit = {},
    onBackgroundPlayModeChange: (String) -> Unit = { onBackgroundMediaPipChange(it == "pip") },
    onDoHConfigChange: (String, String) -> Unit = { _, _ -> },
    onOpenPowerTools: () -> Unit = {},
    onOpenLinkClinic: () -> Unit = {},
    onOpenSiteControls: () -> Unit = {},
    onOpenDownloads: () -> Unit,
    onClearAllData: () -> Unit,
    onInvalidateAdblockCache: () -> Unit = {},
    tapToReadEnabled: Boolean = false,
    onToggleTapToRead: (Boolean) -> Unit = {},
    onOpenUrl: (String) -> Unit = {}
) {
    val p = rememberAnimatedOmarvioPalette(themeMode)
    val locale = rememberActiveAppLocale()
    val isBn = locale.isBangla
    val normalizedTheme = AdBlockEngine.normalizeThemeMode(themeMode)

    Dialog(onDismissRequest = onDismiss) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(max = 640.dp)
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
                Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f)) {
                    Icon(Icons.Default.Settings, contentDescription = null, tint = p.accentCyan, modifier = Modifier.size(22.dp))
                    Spacer(modifier = Modifier.width(10.dp))
                    Column {
                        Text(locale.t("settings_title"), color = p.textPrimary, fontWeight = FontWeight.Bold, fontSize = 16.sp)
                        Text(
                            "OMARVIO · ${locale.t("settings_sub")} · v$installedVersion",
                            color = p.textMuted,
                            fontSize = 11.sp
                        )
                    }
                }
                IconButton(onClick = onDismiss, modifier = Modifier.size(36.dp)) {
                    Icon(Icons.Default.Close, contentDescription = locale.t("close"), tint = p.textMuted)
                }
            }

            Column(
                modifier = Modifier
                    .weight(1f, fill = false)
                    .verticalScroll(rememberScrollState())
                    .padding(horizontal = 14.dp, vertical = 12.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                SettingsUpdatesAndAppearanceSection(
                    installedVersion = installedVersion,
                    installedVersionCode = installedVersionCode,
                    normalizedTheme = normalizedTheme,
                    forceDarkWeb = forceDarkWeb,
                    textZoomPercent = textZoomPercent,
                    desktopZoomPercent = desktopZoomPercent,
                    backgroundPlayMode = backgroundPlayMode,
                    p = p,
                    locale = locale,
                    isBn = isBn,
                    onDismiss = onDismiss,
                    onCheckRemoteUpdate = onCheckRemoteUpdate,
                    onThemeModeChange = onThemeModeChange,
                    onForceDarkChange = onForceDarkChange,
                    onTextZoomChange = onTextZoomChange,
                    onDesktopZoomChange = onDesktopZoomChange,
                    onBackgroundPlayModeChange = onBackgroundPlayModeChange
                )
                SettingsVoiceAndOfficialLinksSection(
                    installedVersion = installedVersion,
                    tapToReadEnabled = tapToReadEnabled,
                    p = p,
                    isBn = isBn,
                    onToggleTapToRead = onToggleTapToRead
                )
                SettingsPrivacyShieldsSection(
                    blockedCount = blockedCount,
                    adBlockEnabled = adBlockEnabled,
                    blockThirdPartyCookies = blockThirdPartyCookies,
                    doNotTrackEnabled = doNotTrackEnabled,
                    stripReferrerEnabled = stripReferrerEnabled,
                    webrtcShieldEnabled = webrtcShieldEnabled,
                    cookieRejecterEnabled = cookieRejecterEnabled,
                    chameleonEnabled = chameleonEnabled,
                    httpsOnlyMode = httpsOnlyMode,
                    localNetworkShieldEnabled = localNetworkShieldEnabled,
                    cnameShieldEnabled = cnameShieldEnabled,
                    sensorBatterySpoofEnabled = sensorBatterySpoofEnabled,
                    ultrasonicBlockEnabled = ultrasonicBlockEnabled,
                    metadataStripperEnabled = metadataStripperEnabled,
                    promptSanitizerEnabled = promptSanitizerEnabled,
                    brandPhishingGuardEnabled = brandPhishingGuardEnabled,
                    activeDeceptionEnabled = activeDeceptionEnabled,
                    behavioralJitterEnabled = behavioralJitterEnabled,
                    decoyTrafficEnabled = decoyTrafficEnabled,
                    antiAdblockDefuserEnabled = antiAdblockDefuserEnabled,
                    bounceTrackingEvictionEnabled = bounceTrackingEvictionEnabled,
                    offscreenWebglShieldEnabled = offscreenWebglShieldEnabled,
                    hardwareScreenNormEnabled = hardwareScreenNormEnabled,
                    blockThirdPartyScriptsGlobal = blockThirdPartyScriptsGlobal,
                    p = p,
                    locale = locale,
                    isBn = isBn,
                    onAdBlockChange = onAdBlockChange,
                    onBlockCookiesChange = onBlockCookiesChange,
                    onDntChange = onDntChange,
                    onStripReferrerChange = onStripReferrerChange,
                    onWebrtcShieldChange = onWebrtcShieldChange,
                    onCookieRejecterChange = onCookieRejecterChange,
                    onChameleonChange = onChameleonChange,
                    onHttpsOnlyChange = onHttpsOnlyChange,
                    onLocalNetworkShieldChange = onLocalNetworkShieldChange,
                    onCnameShieldChange = onCnameShieldChange,
                    onSensorBatterySpoofChange = onSensorBatterySpoofChange,
                    onUltrasonicBlockChange = onUltrasonicBlockChange,
                    onMetadataStripperChange = onMetadataStripperChange,
                    onPromptSanitizerChange = onPromptSanitizerChange,
                    onBrandPhishingGuardChange = onBrandPhishingGuardChange,
                    onActiveDeceptionChange = onActiveDeceptionChange,
                    onBehavioralJitterChange = onBehavioralJitterChange,
                    onDecoyTrafficChange = onDecoyTrafficChange,
                    onAntiAdblockDefuserChange = onAntiAdblockDefuserChange,
                    onBounceTrackingEvictionChange = onBounceTrackingEvictionChange,
                    onOffscreenWebglShieldChange = onOffscreenWebglShieldChange,
                    onHardwareScreenNormChange = onHardwareScreenNormChange,
                    onBlockThirdPartyScriptsGlobalChange = onBlockThirdPartyScriptsGlobalChange,
                    onToggleEnergySaver = onToggleEnergySaver
                )
                SettingsEnergyAndCacheSection(
                    prefs = prefs,
                    coroutineScope = coroutineScope,
                    tabs = tabs,
                    activeTabIndex = activeTabIndex,
                    energySaverEnabled = energySaverEnabled,
                    isSyncingFilterLists = isSyncingFilterLists,
                    dynamicFilterStatus = dynamicFilterStatus,
                    p = p,
                    isBn = isBn,
                    onToggleEnergySaver = onToggleEnergySaver,
                    onSleepAllBackgroundTabs = onSleepAllBackgroundTabs,
                    onSleepTabAt = onSleepTabAt,
                    onCloseTabAt = onCloseTabAt,
                    onSyncFilterListsChange = onSyncFilterListsChange,
                    onInvalidateAdblockCache = onInvalidateAdblockCache
                )
                SettingsAuditAndTelemetrySection(
                    installedVersion = installedVersion,
                    installedVersionCode = installedVersionCode,
                    blockedCount = blockedCount,
                    httpsOnlyMode = httpsOnlyMode,
                    p = p,
                    isBn = isBn,
                    onDismiss = onDismiss,
                    onOpenUrl = onOpenUrl
                )
                SettingsPrivateDnsSection(
                    coroutineScope = coroutineScope,
                    doHMode = doHMode,
                    customDoHInput = customDoHInput,
                    p = p,
                    locale = locale,
                    isBn = isBn,
                    onDoHConfigChange = onDoHConfigChange
                )
                SettingsFiltersAndVaultSection(
                    prefs = prefs,
                    coroutineScope = coroutineScope,
                    easyListEnabled = easyListEnabled,
                    easyPrivacyEnabled = easyPrivacyEnabled,
                    privacyBadgerEnabled = privacyBadgerEnabled,
                    peterLoweEnabled = peterLoweEnabled,
                    malwarePhishingEnabled = malwarePhishingEnabled,
                    annoyancesEnabled = annoyancesEnabled,
                    adguardListEnabled = adguardListEnabled,
                    regionalListEnabled = regionalListEnabled,
                    saveHistory = saveHistory,
                    dynamicFilterStatus = dynamicFilterStatus,
                    isSyncingFilterLists = isSyncingFilterLists,
                    vaultLockEnabled = vaultLockEnabled,
                    vaultPinCode = vaultPinCode,
                    allowedHttpHostsList = allowedHttpHostsList,
                    p = p,
                    locale = locale,
                    isBn = isBn,
                    onEasyListChange = onEasyListChange,
                    onEasyPrivacyChange = onEasyPrivacyChange,
                    onPrivacyBadgerChange = onPrivacyBadgerChange,
                    onPeterLoweChange = onPeterLoweChange,
                    onMalwareChange = onMalwareChange,
                    onAnnoyancesChange = onAnnoyancesChange,
                    onAdguardListChange = onAdguardListChange,
                    onRegionalListChange = onRegionalListChange,
                    onSaveHistoryChange = onSaveHistoryChange,
                    onSyncFilterListsChange = onSyncFilterListsChange,
                    onVaultToggle = onVaultToggle,
                    onRequestSetPin = onRequestSetPin,
                    onUpdateAllowedHttpHosts = onUpdateAllowedHttpHosts
                )
                SettingsSiteDataAndFooterSection(
                    installedVersion = installedVersion,
                    coroutineScope = coroutineScope,
                    activeEngine = activeEngine,
                    isDesktopMode = isDesktopMode,
                    isJsEnabled = isJsEnabled,
                    downloadsCount = downloadsCount,
                    p = p,
                    isBn = isBn,
                    onDismiss = onDismiss,
                    onOpenEngineModal = onOpenEngineModal,
                    onOpenPowerTools = onOpenPowerTools,
                    onOpenLinkClinic = onOpenLinkClinic,
                    onOpenSiteControls = onOpenSiteControls,
                    onToggleDesktopMode = onToggleDesktopMode,
                    onJsChange = onJsChange,
                    onOpenDownloads = onOpenDownloads,
                    onClearAllData = onClearAllData
                )
            }
        }
    }
}

@Composable
internal fun NativeFeedbackAndStatsCard(
    installedVersion: String,
    coroutineScope: CoroutineScope,
    p: OmarvioUiPalette
) {
    val context = LocalContext.current
    val isBn = rememberActiveAppLocale().isBangla
    val localPrefs = remember { context.getSharedPreferences("omarvio_browser_prefs", Context.MODE_PRIVATE) }
    var category by remember { mutableStateOf("feature") }
    var rating by remember { mutableIntStateOf(5) }
    var contactInput by remember { mutableStateOf("") }
    var messageInput by remember { mutableStateOf("") }
    var submitDone by remember { mutableStateOf(false) }
    var localSessions by remember {
        mutableIntStateOf(localPrefs.getInt("local_sessions_count", 1))
    }
    var localFeedbackCount by remember {
        mutableIntStateOf(localPrefs.getInt("local_feedback_count", 0))
    }
    val localBlockedCount = remember { AdBlockEngine.blockedCount.get() }

    LaunchedEffect(Unit) {
        val nextSess = localPrefs.getInt("local_sessions_count", 0) + 1
        localPrefs.edit().putInt("local_sessions_count", nextSess).apply()
        localSessions = nextSess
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
        Text(
            if (isBn) "মতামত ও অন-ডিভাইস পরিসংখ্যান (Zero-Server)" else "Feedback & On-Device Stats (Zero-Server)",
            color = p.textPrimary, fontSize = 13.sp, fontWeight = FontWeight.Bold
        )
        Text(
            text = if (isBn) {
                "ব্লকড ট্র্যাকার: $localBlockedCount · সেশন: $localSessions · আপনার পাঠানো ফিডব্যাক: $localFeedbackCount (১০০% অন-ডিভাইস)"
            } else {
                "Blocked trackers: $localBlockedCount · Sessions: $localSessions · Submitted feedback: $localFeedbackCount (100% on-device)"
            },
            color = p.textMuted,
            fontSize = 10.5.sp
        )

        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            listOf(
                "feature" to (if (isBn) "পরামর্শ" else "Feature"),
                "bug" to (if (isBn) "সমস্যা" else "Bug"),
                "speed" to (if (isBn) "গতি" else "Speed"),
                "general" to (if (isBn) "মতামত" else "General")
            ).forEach { (id, label) ->
                val active = category == id
                Box(
                    modifier = Modifier
                        .weight(1f)
                        .clip(RoundedCornerShape(9.dp))
                        .background(if (active) p.activeBg else p.cardBgAlt)
                        .border(1.dp, if (active) p.activeBorder else p.border, RoundedCornerShape(9.dp))
                        .clickable { category = id }
                        .padding(vertical = 7.dp),
                    contentAlignment = Alignment.Center
                ) {
                    Text(label, color = if (active) p.accentCyan else p.textPrimary, fontSize = 10.5.sp, fontWeight = FontWeight.Bold)
                }
            }
        }

        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
            Text(if (isBn) "রেটিং:" else "Rating:", color = p.textSecondary, fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
            Spacer(modifier = Modifier.width(4.dp))
            for (star in 1..5) {
                Icon(
                    imageVector = if (star <= rating) Icons.Default.Star else Icons.Default.StarBorder,
                    contentDescription = "$star Star",
                    tint = if (star <= rating) Color(0xFFF59E0B) else p.textMuted,
                    modifier = Modifier
                        .size(22.dp)
                        .clickable { rating = star }
                )
            }
        }

        Box(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(10.dp))
                .background(p.cardBgAlt)
                .border(1.dp, p.border, RoundedCornerShape(10.dp))
                .padding(horizontal = 10.dp, vertical = 9.dp)
        ) {
            if (contactInput.isEmpty()) {
                Text(
                    if (isBn) "আপনার নাম / ইমেইল / টেলিগ্রাম (ঐচ্ছিক)" else "Your name / email / Telegram (optional)",
                    color = p.textMuted, fontSize = 11.sp
                )
            }
            BasicTextField(
                value = contactInput,
                onValueChange = { contactInput = it },
                singleLine = true,
                textStyle = TextStyle(color = p.textPrimary, fontSize = 12.sp),
                cursorBrush = SolidColor(p.accentCyan),
                modifier = Modifier.fillMaxWidth()
            )
        }

        Box(
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(min = 66.dp)
                .clip(RoundedCornerShape(10.dp))
                .background(p.cardBgAlt)
                .border(1.dp, p.border, RoundedCornerShape(10.dp))
                .padding(horizontal = 10.dp, vertical = 9.dp)
        ) {
            if (messageInput.isEmpty()) {
                Text(
                    if (isBn) "কোন ফিচার যোগ করা প্রয়োজন বা কী সমস্যা হয়েছে লিখুন..." else "Write what feature you need or issue you ran into...",
                    color = p.textMuted, fontSize = 11.sp
                )
            }
            BasicTextField(
                value = messageInput,
                onValueChange = { messageInput = it },
                textStyle = TextStyle(color = p.textPrimary, fontSize = 12.sp),
                cursorBrush = SolidColor(p.accentCyan),
                modifier = Modifier.fillMaxWidth()
            )
        }

        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Box(
                modifier = Modifier
                    .weight(1f)
                    .clip(RoundedCornerShape(10.dp))
                    .background(p.accentCyan)
                    .clickable {
                        val cleanMsg = messageInput.trim()
                        if (cleanMsg.length < 2) {
                            Toast.makeText(
                                context,
                                if (isBn) "অনুগ্রহ করে বিস্তারিত মতামত লিখুন" else "Please enter your feedback message",
                                Toast.LENGTH_SHORT
                            ).show()
                            return@clickable
                        }
                        val nextCount = localPrefs.getInt("local_feedback_count", 0) + 1
                        localPrefs.edit().putInt("local_feedback_count", nextCount).apply()
                        localFeedbackCount = nextCount
                        submitDone = true
                        try {
                            val titleEnc = URLEncoder.encode("[OMARVIO Android v$installedVersion] $category ($rating★)", "UTF-8")
                            val bodyEnc = URLEncoder.encode(
                                "Rating: $rating / 5\nPlatform: Android v$installedVersion\nContact: ${contactInput.ifBlank { "Anonymous" }}\n\n$cleanMsg",
                                "UTF-8"
                            )
                            val ghUrl = "https://github.com/${OmarvioBinding.OPENSOURCE_REPO}/issues/new?title=$titleEnc&body=$bodyEnc"
                            context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(ghUrl)).apply {
                                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                            })
                            messageInput = ""
                        } catch (_: Exception) {
                            Toast.makeText(
                                context,
                                if (isBn) "ইমেইল বাটনে ট্যাপ করে সরাসরি পাঠাতে পারেন।" else "Tap the email button to send feedback directly.",
                                Toast.LENGTH_SHORT
                            ).show()
                        }
                    }
                    .padding(vertical = 10.dp),
                contentAlignment = Alignment.Center
            ) {
                Text(
                    text = if (isBn) {
                        if (submitDone) "GitHub-এ খুলুন ✓" else "GitHub-এ মতামত দিন"
                    } else {
                        if (submitDone) "Open on GitHub ✓" else "Send on GitHub"
                    },
                    color = p.accentTextOnCyan,
                    fontSize = 11.5.sp,
                    fontWeight = FontWeight.Bold
                )
            }
            Box(
                modifier = Modifier
                    .clip(RoundedCornerShape(10.dp))
                    .background(p.cardBgAlt)
                    .border(1.dp, p.border, RoundedCornerShape(10.dp))
                    .clickable {
                        try {
                            val sub = URLEncoder.encode("[OMARVIO Android Feedback] $category ($rating Stars)", "UTF-8")
                            val bodyText = URLEncoder.encode(
                                "Rating: $rating / 5\nApp: Android v$installedVersion\nContact: ${contactInput.ifBlank { "Anonymous" }}\n\n${messageInput.ifBlank { "-" }}",
                                "UTF-8"
                            )
                            val mailIntent = Intent(Intent.ACTION_SENDTO, Uri.parse("mailto:omarvio@cc.cc?subject=$sub&body=$bodyText"))
                            context.startActivity(mailIntent)
                        } catch (_: Exception) {
                            Toast.makeText(context, "Email: omarvio@cc.cc", Toast.LENGTH_SHORT).show()
                        }
                    }
                    .padding(horizontal = 12.dp, vertical = 10.dp),
                contentAlignment = Alignment.Center
            ) {
                Text("omarvio@cc.cc", color = p.textPrimary, fontSize = 10.5.sp, fontWeight = FontWeight.Bold)
            }
        }
    }
}

@Composable
internal fun NativeSettingToggleRow(
    icon: ImageVector,
    title: String,
    subtitle: String,
    checked: Boolean,
    palette: OmarvioUiPalette = rememberAnimatedOmarvioPalette(AdBlockEngine.themeMode),
    whenOffNote: String? = null,
    badgeText: String? = null,
    badgeRecommendedOn: Boolean = true,
    onCheckedChange: (Boolean) -> Unit
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(14.dp))
            .background(palette.cardBg)
            .border(1.dp, palette.border.copy(alpha = 0.65f), RoundedCornerShape(14.dp))
            .clickable { onCheckedChange(!checked) }
            .padding(horizontal = 12.dp, vertical = 10.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween
    ) {
        Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f).padding(end = 8.dp)) {
            Icon(icon, contentDescription = null, tint = palette.accentCyan, modifier = Modifier.size(20.dp))
            Spacer(modifier = Modifier.width(12.dp))
            Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                Text(title, color = palette.textPrimary, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
                if (!badgeText.isNullOrBlank()) {
                    val badgeColor = if (badgeRecommendedOn) palette.accentGreen else Color(0xFFF59E0B)
                    Text(
                        text = badgeText,
                        color = badgeColor,
                        fontSize = 9.sp,
                        fontWeight = FontWeight.Bold,
                        modifier = Modifier
                            .clip(RoundedCornerShape(4.dp))
                            .background(badgeColor.copy(alpha = 0.14f))
                            .border(0.5.dp, badgeColor.copy(alpha = 0.35f), RoundedCornerShape(4.dp))
                            .padding(horizontal = 5.dp, vertical = 1.dp)
                    )
                }
                Text(subtitle, color = palette.textMuted, fontSize = 11.sp, lineHeight = 14.sp)
                if (!whenOffNote.isNullOrBlank()) {
                    Text(
                        text = whenOffNote,
                        color = Color(0xFFF59E0B).copy(alpha = 0.92f),
                        fontSize = 10.sp,
                        lineHeight = 13.sp,
                        fontWeight = FontWeight.Medium
                    )
                }
            }
        }
        Switch(
            checked = checked,
            onCheckedChange = onCheckedChange,
            colors = SwitchDefaults.colors(
                checkedThumbColor = palette.accentTextOnCyan,
                checkedTrackColor = palette.accentCyan,
                uncheckedThumbColor = palette.textMuted,
                uncheckedTrackColor = palette.cardBgAlt
            )
        )
    }
}

@Composable
internal fun ChromeMenuRow(
    icon: ImageVector,
    label: String,
    palette: OmarvioUiPalette = rememberAnimatedOmarvioPalette(AdBlockEngine.themeMode),
    onClick: () -> Unit
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clickable(onClick = onClick)
            .padding(horizontal = 16.dp, vertical = 10.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Icon(icon, contentDescription = null, tint = palette.textSecondary, modifier = Modifier.size(20.dp))
        Spacer(modifier = Modifier.width(16.dp))
        Text(
            text = label,
            color = palette.textPrimary,
            fontSize = 14.sp,
            maxLines = 2,
            overflow = TextOverflow.Ellipsis,
            lineHeight = 18.sp
        )
    }
}

@Composable
internal fun SavedListDialog(
    title: String,
    entries: List<SavedEntry>,
    emptyText: String,
    onDismiss: () -> Unit,
    onSelect: (SavedEntry) -> Unit,
    onClearAll: (() -> Unit)?,
    themeMode: String = AdBlockEngine.themeMode
) {
    val p = rememberAnimatedOmarvioPalette(themeMode)
    Dialog(onDismissRequest = onDismiss) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(22.dp))
                .background(p.sheetBg)
                .border(1.dp, p.border, RoundedCornerShape(22.dp))
                .padding(16.dp)
        ) {
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                Text(title, color = p.textPrimary, fontWeight = FontWeight.Bold, fontSize = 16.sp)
                if (onClearAll != null && entries.isNotEmpty()) {
                    Text(
                        "মুছে ফেলুন",
                        color = p.dangerText,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.SemiBold,
                        modifier = Modifier.clickable(onClick = onClearAll).padding(4.dp)
                    )
                }
            }
            Spacer(modifier = Modifier.height(12.dp))
            if (entries.isEmpty()) {
                Text(emptyText, color = p.textMuted, fontSize = 13.sp, modifier = Modifier.padding(vertical = 20.dp))
            } else {
                LazyColumn(modifier = Modifier.heightIn(max = 340.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    items(entries) { entry ->
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(12.dp))
                                .background(p.cardBg)
                                .clickable { onSelect(entry) }
                                .padding(horizontal = 12.dp, vertical = 10.dp)
                        ) {
                            Text(entry.title, color = p.textPrimary, fontSize = 13.sp, fontWeight = FontWeight.Medium, maxLines = 1, overflow = TextOverflow.Ellipsis)
                            Text(entry.url, color = p.textMuted, fontSize = 11.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        }
                    }
                }
            }
            Spacer(modifier = Modifier.height(10.dp))
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.End) {
                TextButton(onClick = onDismiss) { Text("বন্ধ করুন", color = p.accentCyan) }
            }
        }
    }
}

@Composable
internal fun WebContextMenuDialog(
    targetUrl: String,
    isImage: Boolean,
    onDismiss: () -> Unit,
    onViewImage: (String) -> Unit,
    onDownloadTarget: (String, Boolean) -> Unit,
    onOpenInNewTab: (String) -> Unit,
    themeMode: String = AdBlockEngine.themeMode
) {
    val context = LocalContext.current
    val p = rememberAnimatedOmarvioPalette(themeMode)
    val isBn = rememberActiveAppLocale().isBangla
    Dialog(onDismissRequest = onDismiss) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(22.dp))
                .background(p.sheetBg)
                .border(1.dp, p.border, RoundedCornerShape(22.dp))
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Text(
                text = if (isImage) {
                    if (isBn) "🖼️ পিকচার অপশন" else "🖼️ Image Options"
                } else {
                    if (isBn) "🔗 লিংক অপশন" else "🔗 Link Options"
                },
                color = p.accentCyan,
                fontWeight = FontWeight.Bold,
                fontSize = 15.sp
            )
            Text(
                text = targetUrl,
                color = p.textMuted,
                fontSize = 11.sp,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis
            )
            HorizontalDivider(color = p.border)
            if (isImage) {
                ChromeMenuRow(Icons.Default.Image, if (isBn) "পিকচার বড় করে দেখুন" else "View Full Image (Zoom)", p) {
                    onDismiss()
                    onViewImage(targetUrl)
                }
                ChromeMenuRow(Icons.Default.Download, if (isBn) "পিকচার অ্যাপেই ডাউনলোড করুন" else "Download Image", p) {
                    onDismiss()
                    onDownloadTarget(targetUrl, true)
                }
            } else {
                ChromeMenuRow(Icons.Default.Download, if (isBn) "ডাউনলোড করুন" else "Download Link", p) {
                    onDismiss()
                    onDownloadTarget(targetUrl, false)
                }
            }
            ChromeMenuRow(Icons.Default.Add, if (isBn) "নতুন ট্যাবে খুলুন" else "Open in New Tab", p) {
                onDismiss()
                onOpenInNewTab(targetUrl)
            }
            ChromeMenuRow(Icons.Default.ContentCopy, if (isBn) "লিংক কপি করুন" else "Copy Link", p) {
                val cm = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                cm.setPrimaryClip(ClipData.newPlainText("OMARVIO URL", targetUrl))
                Toast.makeText(context, if (isBn) "📋 লিংক কপি হয়েছে" else "📋 Link copied", Toast.LENGTH_SHORT).show()
                onDismiss()
            }
        }
    }
}

@Composable
internal fun InAppImageViewerDialog(
    imageSource: String,
    localPath: String,
    title: String,
    pageReferer: String,
    onDownloadImage: ((String) -> Unit)?,
    onDismiss: () -> Unit
) {
    val context = LocalContext.current
    var bitmap by remember(imageSource, localPath) { mutableStateOf<ImageBitmap?>(null) }
    var isLoading by remember(imageSource, localPath) { mutableStateOf(true) }
    var errorMsg by remember(imageSource, localPath) { mutableStateOf<String?>(null) }
    var scale by remember { mutableFloatStateOf(1f) }
    var offsetX by remember { mutableFloatStateOf(0f) }
    var offsetY by remember { mutableFloatStateOf(0f) }

    LaunchedEffect(imageSource, localPath) {
        isLoading = true
        errorMsg = null
        val loaded = withContext(Dispatchers.IO) {
            try {
                if (localPath.isNotBlank() && File(localPath).exists()) {
                    BitmapFactory.decodeFile(localPath)?.asImageBitmap()
                } else if (imageSource.startsWith("content://")) {
                    context.contentResolver.openInputStream(Uri.parse(imageSource))?.use {
                        BitmapFactory.decodeStream(it)?.asImageBitmap()
                    }
                } else if (imageSource.startsWith("data:image/")) {
                    val b64 = imageSource.substringAfter("base64,", "")
                    if (b64.isNotEmpty()) {
                        val bytes = Base64.decode(b64, Base64.DEFAULT)
                        BitmapFactory.decodeByteArray(bytes, 0, bytes.size)?.asImageBitmap()
                    } else null
                } else {
                    val conn = (URL(imageSource).openConnection() as HttpURLConnection).apply {
                        connectTimeout = 9000
                        readTimeout = 14000
                        instanceFollowRedirects = true
                        setRequestProperty("User-Agent", MOBILE_USER_AGENT)
                        if (pageReferer.isNotBlank()) setRequestProperty("Referer", pageReferer)
                        val cookie = try { CookieManager.getInstance().getCookie(imageSource) } catch (_: Exception) { null }
                        if (!cookie.isNullOrBlank()) setRequestProperty("Cookie", cookie)
                    }
                    if (conn.responseCode in 200..299) {
                        conn.inputStream.use { BitmapFactory.decodeStream(it)?.asImageBitmap() }
                    } else null
                }
            } catch (_: Exception) {
                null
            }
        }
        bitmap = loaded
        isLoading = false
        if (loaded == null) {
            errorMsg = "পিকচারটি লোড করা যায়নি"
        }
    }

    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(usePlatformDefaultWidth = false)
    ) {
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(Color(0xFF05070E))
        ) {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .pointerInput(Unit) {
                        detectTransformGestures { _, pan, zoom, _ ->
                            val newScale = (scale * zoom).coerceIn(1f, 5f)
                            scale = newScale
                            if (newScale > 1f) {
                                offsetX += pan.x
                                offsetY += pan.y
                            } else {
                                offsetX = 0f
                                offsetY = 0f
                            }
                        }
                    },
                contentAlignment = Alignment.Center
            ) {
                when {
                    isLoading -> {
                        CircularProgressIndicator(color = Color(0xFF38BDF8))
                    }
                    bitmap != null -> {
                        Image(
                            bitmap = bitmap!!,
                            contentDescription = title,
                            contentScale = ContentScale.Fit,
                            modifier = Modifier
                                .fillMaxSize()
                                .graphicsLayer(
                                    scaleX = scale,
                                    scaleY = scale,
                                    translationX = offsetX,
                                    translationY = offsetY
                                )
                        )
                    }
                    else -> {
                        Text(errorMsg ?: "পিকচার পাওয়া যায়নি", color = Color(0xFFFDA4AF), fontSize = 14.sp)
                    }
                }
            }

            Row(
                modifier = Modifier
                    .align(Alignment.TopCenter)
                    .fillMaxWidth()
                    .statusBarsPadding()
                    .background(Color.Black.copy(alpha = 0.65f))
                    .padding(horizontal = 12.dp, vertical = 10.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                IconButton(onClick = onDismiss, modifier = Modifier.size(36.dp)) {
                    Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back", tint = Color.White)
                }
                Text(
                    text = title.ifBlank { "OMARVIO Image Viewer" },
                    color = Color.White,
                    fontSize = 14.sp,
                    fontWeight = FontWeight.SemiBold,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.weight(1f).padding(horizontal = 8.dp)
                )
                if (onDownloadImage != null && !imageSource.startsWith("content://")) {
                    Row(
                        modifier = Modifier
                            .clip(RoundedCornerShape(10.dp))
                            .background(Color(0xFF10B981))
                            .clickable { onDownloadImage(imageSource) }
                            .padding(horizontal = 12.dp, vertical = 7.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        Icon(Icons.Default.Download, contentDescription = "Download", tint = Color(0xFF022C22), modifier = Modifier.size(16.dp))
                        Text("ডাউনলোড", color = Color(0xFF022C22), fontSize = 12.sp, fontWeight = FontWeight.Bold)
                    }
                }
            }
        }
    }
}

@Composable
internal fun AddToHomeScreenPwaDialog(
    initialTitle: String,
    targetUrl: String,
    faviconBitmap: Bitmap?,
    isPwaDetected: Boolean,
    isSystemPinSupported: Boolean,
    onConfirmInstall: (finalTitle: String) -> Unit,
    onOpenShortcutPermissionSettings: () -> Unit,
    onDismiss: () -> Unit,
    themeMode: String = AdBlockEngine.themeMode
) {
    val p = rememberAnimatedOmarvioPalette(themeMode)
    var titleInput by remember(initialTitle, targetUrl) {
        mutableStateOf(initialTitle.ifBlank { "OMARVIO Web App" })
    }
    val brandLogoRes = remember(targetUrl, titleInput) {
        brandLogoResId(targetUrl) ?: brandLogoResId(titleInput)
    }

    Dialog(onDismissRequest = onDismiss) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(22.dp))
                .background(p.sheetBg)
                .border(1.dp, p.border, RoundedCornerShape(22.dp))
                .padding(18.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp),
                modifier = Modifier.fillMaxWidth()
            ) {
                Box(
                    modifier = Modifier
                        .size(48.dp)
                        .clip(RoundedCornerShape(14.dp))
                        .background(p.cardBg)
                        .border(1.dp, p.activeBorder.copy(alpha = 0.55f), RoundedCornerShape(14.dp)),
                    contentAlignment = Alignment.Center
                ) {
                    when {
                        faviconBitmap != null && !faviconBitmap.isRecycled -> {
                            Image(
                                bitmap = faviconBitmap.asImageBitmap(),
                                contentDescription = titleInput,
                                contentScale = ContentScale.Crop,
                                modifier = Modifier
                                    .size(34.dp)
                                    .clip(RoundedCornerShape(8.dp))
                            )
                        }
                        brandLogoRes != null -> {
                            Image(
                                painter = painterResource(brandLogoRes),
                                contentDescription = titleInput,
                                contentScale = ContentScale.Fit,
                                modifier = Modifier.size(32.dp)
                            )
                        }
                        targetUrl.contains(OmarvioBinding.WEB_DOMAIN, ignoreCase = true) ||
                            targetUrl.contains("omarvio-browser.pages.dev", ignoreCase = true) -> {
                            Image(
                                painter = painterResource(R.drawable.omarvio_logo),
                                contentDescription = "OMARVIO BROWSER",
                                contentScale = ContentScale.Crop,
                                modifier = Modifier
                                    .size(36.dp)
                                    .clip(RoundedCornerShape(10.dp))
                            )
                        }
                        else -> {
                            Text(
                                text = titleInput.trim().firstOrNull()?.uppercaseChar()?.toString() ?: "W",
                                color = p.accentCyan,
                                fontSize = 20.sp,
                                fontWeight = FontWeight.ExtraBold
                            )
                        }
                    }
                }

                Column(modifier = Modifier.weight(1f)) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        Text(
                            text = "হোম স্ক্রিনে যুক্ত করুন",
                            color = p.textPrimary,
                            fontSize = 15.sp,
                            fontWeight = FontWeight.Bold
                        )
                        Box(
                            modifier = Modifier
                                .clip(RoundedCornerShape(6.dp))
                                .background(
                                    if (isPwaDetected) p.accentGreenBg else p.cardBgAlt
                                )
                                .padding(horizontal = 6.dp, vertical = 2.dp)
                        ) {
                            Text(
                                text = if (isPwaDetected) "PWA" else "App",
                                color = if (isPwaDetected) p.accentGreenText else p.accentCyan,
                                fontSize = 10.sp,
                                fontWeight = FontWeight.Bold
                            )
                        }
                    }
                    Text(
                        text = targetUrl,
                        color = p.textMuted,
                        fontSize = 11.sp,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
            }

            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Text(
                    text = "অ্যাপ / শর্টকাটের নাম",
                    color = p.textSecondary,
                    fontSize = 12.sp,
                    fontWeight = FontWeight.Medium
                )
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(12.dp))
                        .background(p.inputBg)
                        .border(1.dp, p.border, RoundedCornerShape(12.dp))
                        .padding(horizontal = 12.dp, vertical = 10.dp)
                ) {
                    BasicTextField(
                        value = titleInput,
                        onValueChange = { if (it.length <= 28) titleInput = it },
                        singleLine = true,
                        textStyle = TextStyle(
                            color = p.textPrimary,
                            fontSize = 14.sp,
                            fontWeight = FontWeight.SemiBold
                        ),
                        cursorBrush = SolidColor(p.accentCyan),
                        modifier = Modifier.fillMaxWidth()
                    )
                }
            }

            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(12.dp))
                    .background(p.activeBg)
                    .border(1.dp, p.activeBorder.copy(alpha = 0.45f), RoundedCornerShape(12.dp))
                    .padding(10.dp)
            ) {
                Text(
                    text = if (isSystemPinSupported) {
                        "ℹ️ এই অ্যাপটি Chrome-এর মতো আলাদা পূর্ণ-স্ক্রিন PWA অ্যাপ হিসেবে ইনস্টল হবে। Xiaomi / HyperOS বা Redmi ফোনে হোম স্ক্রিনে আইকন না এলে 'পারমিশন সেটিংস' থেকে 'Home screen shortcuts -> Always allow' চালু করুন।"
                    } else {
                        "ℹ️ এটি OMARVIO ইনস্টল করা PWA লিস্টে যুক্ত হবে এবং লঞ্চার থেকে আলাদা অ্যাপ উইন্ডোতে খুলবে।"
                    },
                    color = p.textSecondary,
                    fontSize = 11.sp,
                    lineHeight = 16.sp
                )
            }

            Button(
                onClick = { onConfirmInstall(titleInput.trim().ifBlank { initialTitle }) },
                colors = ButtonDefaults.buttonColors(
                    containerColor = p.accentCyan,
                    contentColor = p.accentTextOnCyan
                ),
                shape = RoundedCornerShape(12.dp),
                modifier = Modifier.fillMaxWidth()
            ) {
                Icon(
                    imageVector = Icons.Default.AddToHomeScreen,
                    contentDescription = null,
                    modifier = Modifier.size(18.dp)
                )
                Spacer(modifier = Modifier.width(6.dp))
                Text(
                    text = if (isPwaDetected) "হোম স্ক্রিনে ইনস্টল করুন (PWA)" else "হোম স্ক্রিনে পিন করুন",
                    fontSize = 13.sp,
                    fontWeight = FontWeight.Bold
                )
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                OutlinedButton(
                    onClick = onOpenShortcutPermissionSettings,
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.weight(1f)
                ) {
                    Icon(
                        imageVector = Icons.Default.Settings,
                        contentDescription = null,
                        tint = p.accentCyan,
                        modifier = Modifier.size(15.dp)
                    )
                    Spacer(modifier = Modifier.width(5.dp))
                    Text(
                        text = "পারমিশন সেটিংস",
                        color = p.accentCyan,
                        fontSize = 11.sp,
                        maxLines = 1
                    )
                }

                TextButton(
                    onClick = onDismiss,
                    shape = RoundedCornerShape(12.dp)
                ) {
                    Text(
                        text = "বাতিল",
                        color = p.textMuted,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.SemiBold
                    )
                }
            }
        }
    }
}

internal data class NativeSuggestionItem(
    val text: String,
    val subtitle: String,
    val url: String? = null,
    val kind: String = "web" // "history" | "bookmark" | "web" | "trending"
)

internal fun buildLocalSuggestions(
    query: String,
    bookmarks: List<SavedEntry>,
    historyList: List<SavedEntry>,
    maxItems: Int = 7
): List<NativeSuggestionItem> {
    val clean = query.trim()
    val lower = clean.lowercase()
    val out = mutableListOf<NativeSuggestionItem>()
    val seen = HashSet<String>()

    fun addUnique(item: NativeSuggestionItem) {
        val key = item.text.lowercase()
        if (seen.add(key)) out.add(item)
    }

    if (clean.isEmpty()) {
        historyList.take(3).forEach { h ->
            addUnique(NativeSuggestionItem(text = h.title.ifBlank { h.url }, subtitle = h.url, url = h.url, kind = "history"))
        }
        bookmarks.take(2).forEach { b ->
            addUnique(NativeSuggestionItem(text = b.title.ifBlank { b.url }, subtitle = b.url, url = b.url, kind = "bookmark"))
        }
        listOf(
            "Bangladesh news live today",
            "Artificial Intelligence tools 2026",
            "Weather forecast today",
            "Omarvio Global Browser"
        ).forEach { topic ->
            if (out.size < maxItems) {
                addUnique(NativeSuggestionItem(text = topic, subtitle = "জনপ্রিয় সার্চ · Trending", kind = "trending"))
            }
        }
        return out.take(maxItems)
    }

    if (clean.length >= 2) {
        val crossAppItems = listOf(
            Triple(listOf("omarvio", "omar view", "omervio", "omarbio", "umarvio", "ওমারভিও", "ওমর ভিউ", "ওমর"), "OMARVIO BROWSER · Official Hub", "https://omarvio-browser.pages.dev/"),
            Triple(listOf("omarvio", "omar view", "store", "ওমারভিও", "স্টোর"), "OMARVIO App Store · Official Releases", "https://omarvio-app.pages.dev/"),
            Triple(listOf("omarvio", "global", "ltd", "website", "ওমারভিও"), "OMARVIO GLOBAL LTD. · Official Website", "https://omarvio.pages.dev/"),
            Triple(listOf("facebook", "fb", "ফেসবুক", "fb.com"), "Facebook · Open Ad-Free in OMARVIO", "https://m.facebook.com/"),
            Triple(listOf("linkedin", "in", "লিংকডইন", "lnkd"), "LinkedIn · Open Cleanly in OMARVIO", "https://www.linkedin.com/"),
            Triple(listOf("youtube", "yt", "ইউটিউব", "youtu.be"), "YouTube · Ad-Free + Background PiP", "https://m.youtube.com/"),
            Triple(listOf("instagram", "insta", "ig", "ইনস্টাগ্রাম"), "Instagram · Tracker-Free Web App", "https://www.instagram.com/"),
            Triple(listOf("whatsapp", "wa", "হোয়াটসঅ্যাপ"), "WhatsApp Web · Direct Link Opener", "https://web.whatsapp.com/"),
            Triple(listOf("telegram", "tg", "t.me", "টেলিগ্রাম"), "Telegram Web · Direct Link Viewer", "https://web.telegram.org/"),
            Triple(listOf("twitter", "x.com", "tweet", "টুইটার"), "X (Twitter) · Ad-Free Reader", "https://x.com/"),
            Triple(listOf("github", "git", "apk", "omarvio"), "GitHub · OMARVIO Official APK & PC", "https://github.com/omarvio-live/omarvio.browser.apk")
        )
        crossAppItems.forEach { (keys, label, targetUrl) ->
            val matched = keys.any { k ->
                if (k.length <= 2) lower == k else k.startsWith(lower) || lower.contains(k)
            }
            if (matched && out.size < maxItems) {
                addUnique(NativeSuggestionItem(text = label, subtitle = targetUrl, url = targetUrl, kind = "url"))
            }
        }
    }

    bookmarks.filter {
        it.title.lowercase().contains(lower) || it.url.lowercase().contains(lower)
    }.take(2).forEach { b ->
        addUnique(NativeSuggestionItem(text = b.title.ifBlank { b.url }, subtitle = b.url, url = b.url, kind = "bookmark"))
    }

    historyList.filter {
        it.title.lowercase().contains(lower) || it.url.lowercase().contains(lower)
    }.take(3).forEach { h ->
        addUnique(NativeSuggestionItem(text = h.title.ifBlank { h.url }, subtitle = h.url, url = h.url, kind = "history"))
    }

    return out.take(maxItems)
}

private val androidSuggestionCache = java.util.concurrent.ConcurrentHashMap<String, Pair<Long, List<String>>>()
private const val SUGGESTION_CACHE_TTL_MS = 5 * 60 * 1000L

internal suspend fun fetchAndroidSearchSuggestions(
    query: String,
    bookmarks: List<SavedEntry>,
    historyList: List<SavedEntry>,
    maxItems: Int = 8
): List<NativeSuggestionItem> = withContext(Dispatchers.IO) {
    val clean = query.trim()
    val base = buildLocalSuggestions(clean, bookmarks, historyList, maxItems).toMutableList()
    if (clean.length < 2) return@withContext base

    val seen = base.mapTo(HashSet()) { it.text.lowercase() }
    val cacheKey = clean.lowercase()
    val now = System.currentTimeMillis()
    val cachedTerms = androidSuggestionCache[cacheKey]?.takeIf { now - it.first < SUGGESTION_CACHE_TTL_MS }?.second

    val remoteTerms: List<String> = if (cachedTerms != null) {
        cachedTerms
    } else {
        val collected = ArrayList<String>(8)
        val hasBangla = clean.any { it in '\u0980'..'\u09FF' }
        val encoded = URLEncoder.encode(clean, "UTF-8")

        // 1. Fast DuckDuckGo Autocomplete (works cleanly across general queries)
        try {
            val ddgConn = (URL("https://ac.duckduckgo.com/ac/?q=$encoded&type=list").openConnection() as HttpURLConnection).apply {
                connectTimeout = 1600
                readTimeout = 1600
                setRequestProperty("User-Agent", MOBILE_USER_AGENT)
            }
            if (ddgConn.responseCode == 200) {
                val raw = ddgConn.inputStream.bufferedReader().use { it.readText() }
                val rootArr = JSONArray(raw)
                val listArr = rootArr.optJSONArray(1)
                if (listArr != null) {
                    for (i in 0 until listArr.length()) {
                        val term = listArr.optString(i, "").trim()
                        if (term.isNotEmpty() && term !in collected) {
                            collected.add(term)
                        }
                    }
                }
            }
            ddgConn.disconnect()
        } catch (_: Exception) {
        }

        // 2. Wikipedia OpenSearch fallback/enrichment for Bangla or encyclopedia terms
        if (collected.size < 4) {
            val hosts = if (hasBangla) listOf("bn.wikipedia.org", "en.wikipedia.org") else listOf("en.wikipedia.org")
            for (host in hosts) {
                if (collected.size >= maxItems) break
                try {
                    val endpoint = "https://$host/w/api.php?action=opensearch&search=$encoded&limit=5&namespace=0&format=json"
                    val conn = (URL(endpoint).openConnection() as HttpURLConnection).apply {
                        connectTimeout = 1600
                        readTimeout = 1600
                        setRequestProperty("User-Agent", "OMARVIO-Browser/2.0 (Android; Direct)")
                    }
                    if (conn.responseCode == 200) {
                        val raw = conn.inputStream.bufferedReader().use { it.readText() }
                        val rootArr = JSONArray(raw)
                        val titles = rootArr.optJSONArray(1)
                        if (titles != null) {
                            for (i in 0 until titles.length()) {
                                val term = titles.optString(i, "").trim()
                                if (term.isNotEmpty() && term !in collected) {
                                    collected.add(term)
                                }
                            }
                        }
                    }
                    conn.disconnect()
                } catch (_: Exception) {
                }
            }
        }

        if (collected.isNotEmpty()) {
            if (androidSuggestionCache.size > 64) {
                androidSuggestionCache.clear()
            }
            androidSuggestionCache[cacheKey] = now to collected
        }
        collected
    }

    for (term in remoteTerms) {
        if (base.size >= maxItems) break
        if (seen.add(term.lowercase())) {
            base.add(
                NativeSuggestionItem(
                    text = term,
                    subtitle = "OMARVIO Smart সাজেশন",
                    kind = "web"
                )
            )
        }
    }

    if (base.none { it.kind == "web" } && !clean.contains(".")) {
        listOf(
            "$clean wikipedia",
            "$clean latest news",
            "$clean meaning"
        ).forEach { fallbackTerm ->
            if (base.size < maxItems && seen.add(fallbackTerm.lowercase())) {
                base.add(NativeSuggestionItem(text = fallbackTerm, subtitle = "Smart প্রস্তাবনা", kind = "web"))
            }
        }
    }

    base.take(maxItems)
}

@Composable
internal fun NativeSearchSuggestionCard(
    suggestions: List<NativeSuggestionItem>,
    onSelect: (NativeSuggestionItem) -> Unit,
    onFill: (String) -> Unit,
    modifier: Modifier = Modifier,
    themeMode: String = AdBlockEngine.themeMode
) {
    if (suggestions.isEmpty()) return
    val p = rememberAnimatedOmarvioPalette(themeMode)
    Column(
        modifier = modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(18.dp))
            .background(p.sheetBg)
            .border(1.dp, p.border, RoundedCornerShape(18.dp))
            .padding(vertical = 4.dp)
    ) {
        suggestions.take(7).forEachIndexed { idx, item ->
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clickable { onSelect(item) }
                    .padding(horizontal = 12.dp, vertical = 9.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Icon(
                    imageVector = when (item.kind) {
                        "history" -> Icons.Default.History
                        "bookmark" -> Icons.Default.Bookmark
                        "trending" -> Icons.Default.AutoAwesome
                        else -> if (item.url != null) Icons.Default.Public else Icons.Default.Search
                    },
                    contentDescription = null,
                    tint = when (item.kind) {
                        "history" -> p.accentCyan
                        "bookmark" -> Color(0xFFF59E0B)
                        "trending" -> p.accentGreen
                        else -> p.textMuted
                    },
                    modifier = Modifier.size(16.dp)
                )
                Spacer(modifier = Modifier.width(10.dp))
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = item.text,
                        color = p.textPrimary,
                        fontSize = 13.sp,
                        fontWeight = FontWeight.Medium,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                    if (item.subtitle.isNotBlank()) {
                        Text(
                            text = item.subtitle,
                            color = p.textMuted,
                            fontSize = 10.sp,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                }
                if (item.url == null) {
                    Spacer(modifier = Modifier.width(6.dp))
                    Box(
                        modifier = Modifier
                            .size(28.dp)
                            .clip(CircleShape)
                            .clickable { onFill(item.text) },
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = Icons.AutoMirrored.Filled.ArrowForward,
                            contentDescription = "Fill query",
                            tint = p.textMuted,
                            modifier = Modifier.size(14.dp)
                        )
                    }
                }
            }
            if (idx < minOf(suggestions.size, 7) - 1) {
                HorizontalDivider(color = p.border, modifier = Modifier.padding(horizontal = 12.dp))
            }
        }
    }
}

@Composable
internal fun NativeAppSuiteDialog(
    isHomeVisible: Boolean,
    splitScreenActive: Boolean,
    onDismiss: () -> Unit,
    onToggleSplitScreen: () -> Unit,
    onOpenMiniWindow: () -> Unit,
    onExportPdf: () -> Unit,
    onOpenTrackerRadar: () -> Unit,
    onOpenSandboxedTab: () -> Unit,
    onOpenAiAssistant: () -> Unit,
    onOpenQrScanner: () -> Unit = {},
    onOpenInstalledPwas: () -> Unit = {},
    onOpenPowerTools: () -> Unit = {},
    onOpenLinkClinic: () -> Unit = {},
    onOpenSiteControls: () -> Unit = {},
    onOpenLocalDoc: () -> Unit = {},
    onOpenDocsTab: (String) -> Unit = {},
    onOpenUrl: (String) -> Unit,
    onOpenSettings: () -> Unit,
    themeMode: String = AdBlockEngine.themeMode
) {
    val p = rememberAnimatedOmarvioPalette(themeMode)
    val locale = rememberActiveAppLocale()
    Dialog(onDismissRequest = onDismiss) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(max = 620.dp)
                .clip(RoundedCornerShape(24.dp))
                .background(p.sheetBg)
                .border(1.dp, p.border, RoundedCornerShape(24.dp))
                .verticalScroll(rememberScrollState())
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Icon(Icons.Default.Apps, contentDescription = null, tint = p.accentCyan, modifier = Modifier.size(22.dp))
                    Column {
                        Text(locale.t("suite_title"), color = p.textPrimary, fontWeight = FontWeight.Bold, fontSize = 15.sp)
                        Text(locale.t("suite_sub"), color = p.textMuted, fontSize = 11.sp)
                    }
                }
                IconButton(onClick = onDismiss, modifier = Modifier.size(30.dp)) {
                    Icon(Icons.Default.Close, contentDescription = locale.t("close"), tint = p.textMuted)
                }
            }

            ChromeMenuRow(Icons.Default.Tune, locale.t("menu_power_tools"), p) {
                onDismiss(); onOpenPowerTools()
            }
            ChromeMenuRow(Icons.Default.Link, locale.t("menu_link_clinic"), p) {
                onDismiss(); onOpenLinkClinic()
            }
            ChromeMenuRow(Icons.Default.Build, locale.t("menu_site_controls"), p) {
                onDismiss(); onOpenSiteControls()
            }
            ChromeMenuRow(Icons.Default.Description, locale.t("menu_open_doc"), p) {
                onDismiss(); onOpenLocalDoc()
            }
            ChromeMenuRow(
                icon = Icons.Default.Splitscreen,
                label = if (splitScreenActive) "${locale.t("menu_split_exit")} ✓" else locale.t("menu_split_enter"),
                palette = p
            ) { onDismiss(); onToggleSplitScreen() }

            if (!isHomeVisible) {
                ChromeMenuRow(Icons.Default.Laptop, locale.t("menu_mini_window"), p) {
                    onDismiss(); onOpenMiniWindow()
                }
                ChromeMenuRow(Icons.Default.Download, locale.t("menu_export_pdf"), p) {
                    onDismiss(); onExportPdf()
                }
            }

            ChromeMenuRow(Icons.Default.QrCodeScanner, locale.t("menu_qr_scanner"), p) {
                onDismiss(); onOpenQrScanner()
            }
            ChromeMenuRow(Icons.Default.AddToHomeScreen, locale.t("menu_installed_pwas"), p) {
                onDismiss(); onOpenInstalledPwas()
            }
            ChromeMenuRow(Icons.Default.Shield, locale.t("menu_tracker_radar"), p) {
                onDismiss(); onOpenTrackerRadar()
            }
            ChromeMenuRow(Icons.Default.VisibilityOff, locale.t("suite_sandbox_tab"), p) {
                onDismiss(); onOpenSandboxedTab()
            }
            ChromeMenuRow(Icons.Default.AutoAwesome, locale.t("menu_ai_assistant"), p) {
                onDismiss(); onOpenAiAssistant()
            }
            ChromeMenuRow(Icons.Default.MenuBook, locale.t("menu_user_guide"), p) {
                onDismiss(); onOpenDocsTab("guide")
            }
            ChromeMenuRow(Icons.Default.PrivacyTip, locale.t("menu_privacy_terms"), p) {
                onDismiss(); onOpenDocsTab("privacy")
            }
            ChromeMenuRow(Icons.Default.Public, locale.t("suite_app_store"), p) {
                onDismiss(); onOpenUrl("https://omarvio-app.pages.dev")
            }
            ChromeMenuRow(Icons.Default.Translate, locale.t("menu_language"), p) {
                onDismiss(); onOpenSettings()
            }
            ChromeMenuRow(Icons.Default.Settings, locale.t("suite_full_settings"), p) {
                onDismiss(); onOpenSettings()
            }
        }
    }
}

@SuppressLint("SetJavaScriptEnabled")
@Composable
internal fun FloatingMiniBrowserDialog(
    initialUrl: String,
    assetLoader: WebViewAssetLoader,
    onExpandToTab: (String) -> Unit,
    onDismiss: () -> Unit,
    themeMode: String = AdBlockEngine.themeMode,
    harmonizeWebPage: Boolean = true
) {
    val p = rememberAnimatedOmarvioPalette(themeMode)
    var liveUrl by remember(initialUrl) { mutableStateOf(initialUrl.ifBlank { OmarvioBinding.WEB_DOMAIN }) }
    var miniTitle by remember { mutableStateOf("Mini Window") }

    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(usePlatformDefaultWidth = false)
    ) {
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(Color.Black.copy(alpha = 0.35f))
                .clickable { onDismiss() },
            contentAlignment = Alignment.Center
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth(0.92f)
                    .fillMaxHeight(0.62f)
                    .clip(RoundedCornerShape(20.dp))
                    .background(p.sheetBg)
                    .border(1.5.dp, p.accentCyan, RoundedCornerShape(20.dp))
                    .clickable(enabled = false) {}
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(p.topBarBg)
                        .padding(horizontal = 12.dp, vertical = 8.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Column(modifier = Modifier.weight(1f).padding(end = 8.dp)) {
                        Text(miniTitle, color = p.textPrimary, fontWeight = FontWeight.Bold, fontSize = 12.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        Text(liveUrl, color = p.accentCyan, fontSize = 10.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(4.dp), verticalAlignment = Alignment.CenterVertically) {
                        Text(
                            text = "Expand",
                            color = p.accentTextOnCyan,
                            fontSize = 10.sp,
                            fontWeight = FontWeight.Bold,
                            modifier = Modifier
                                .clip(RoundedCornerShape(8.dp))
                                .background(p.accentCyan)
                                .clickable { onExpandToTab(liveUrl) }
                                .padding(horizontal = 8.dp, vertical = 4.dp)
                        )
                        IconButton(onClick = onDismiss, modifier = Modifier.size(28.dp)) {
                            Icon(Icons.Default.Close, contentDescription = "Close", tint = p.textPrimary, modifier = Modifier.size(16.dp))
                        }
                    }
                }
                AndroidView(
                    factory = { ctx ->
                        WebView(ctx).apply {
                            layoutParams = ViewGroup.LayoutParams(
                                ViewGroup.LayoutParams.MATCH_PARENT,
                                ViewGroup.LayoutParams.MATCH_PARENT
                            )
                            setBackgroundColor(AndroidColor.parseColor(p.androidPageBgHex))
                            settings.javaScriptEnabled = true
                            settings.domStorageEnabled = true
                            settings.useWideViewPort = true
                            settings.loadWithOverviewMode = true
                            settings.layoutAlgorithm = WebSettings.LayoutAlgorithm.TEXT_AUTOSIZING
                            settings.textZoom = effectiveWebViewTextZoom(ctx, 100)
                            webViewClient = OmarVioWebViewClient(
                                context = ctx,
                                onPageTitleChanged = { if (it.isNotBlank()) miniTitle = it },
                                onUrlChanged = { if (it.isNotBlank()) liveUrl = it },
                                onLoadingStateChanged = {},
                                assetLoader = assetLoader,
                                harmonizeWebPageProvider = { harmonizeWebPage }
                            )
                            loadUrl(liveUrl)
                        }
                    },
                    onRelease = { wv ->
                        try {
                            wv.stopLoading()
                            wv.destroy()
                        } catch (_: Exception) {}
                    },
                    modifier = Modifier.fillMaxWidth().weight(1f)
                )
            }
        }
    }
}

@Composable
internal fun NativeLocalDocumentDialog(
    doc: LocalDocumentState,
    isTtsSpeaking: Boolean,
    onSpeakText: (String) -> Unit,
    onStopSpeak: () -> Unit,
    onDismiss: () -> Unit,
    themeMode: String = AdBlockEngine.themeMode
) {
    val context = LocalContext.current
    val p = rememberAnimatedOmarvioPalette(themeMode)
    var currentPageIndex by remember(doc) { mutableIntStateOf(0) }
    var pageCount by remember(doc) { mutableIntStateOf(0) }
    var pageBitmap by remember(doc) { mutableStateOf<ImageBitmap?>(null) }
    var pdfError by remember(doc) { mutableStateOf<String?>(null) }
    var fontSizeSp by remember { mutableIntStateOf(15) }
    var sepiaTheme by remember { mutableStateOf(false) }

    if (doc.isPdf) {
        LaunchedEffect(doc, currentPageIndex) {
            pdfError = null
            val rendered = withContext(Dispatchers.IO) {
                var pfd: ParcelFileDescriptor? = null
                var renderer: PdfRenderer? = null
                try {
                    val file = File(doc.cachedFilePath)
                    pfd = if (file.exists()) {
                        ParcelFileDescriptor.open(file, ParcelFileDescriptor.MODE_READ_ONLY)
                    } else {
                        context.contentResolver.openFileDescriptor(Uri.parse(doc.uriString), "r")
                    }
                    if (pfd == null) return@withContext null
                    renderer = PdfRenderer(pfd)
                    val total = renderer.pageCount
                    if (total <= 0) return@withContext null
                    val idx = currentPageIndex.coerceIn(0, total - 1)
                    val page = renderer.openPage(idx)
                    val targetW = (page.width * 2).coerceIn(720, 1800)
                    val targetH = ((targetW.toFloat() / page.width.coerceAtLeast(1)) * page.height).toInt().coerceIn(720, 2600)
                    val bmp = Bitmap.createBitmap(targetW, targetH, Bitmap.Config.ARGB_8888)
                    bmp.eraseColor(AndroidColor.WHITE)
                    page.render(bmp, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)
                    page.close()
                    total to bmp.asImageBitmap()
                } catch (e: Exception) {
                    pdfError = e.message ?: "PDF রেন্ডার করা যায়নি"
                    null
                } finally {
                    try { renderer?.close() } catch (_: Exception) {}
                    try { pfd?.close() } catch (_: Exception) {}
                }
            }
            if (rendered != null) {
                pageCount = rendered.first
                pageBitmap = rendered.second
            } else if (pdfError == null) {
                pdfError = "PDF ফাইলটি পড়া যায়নি"
            }
        }
    }

    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(usePlatformDefaultWidth = false)
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .background(if (!doc.isPdf && sepiaTheme) Color(0xFFF6EFDE) else p.appBg)
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .statusBarsPadding()
                    .background(p.topBarBg)
                    .padding(horizontal = 12.dp, vertical = 10.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f)) {
                    IconButton(onClick = onDismiss, modifier = Modifier.size(34.dp)) {
                        Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Close", tint = p.textPrimary)
                    }
                    Spacer(modifier = Modifier.width(6.dp))
                    Column {
                        Text(doc.title, color = p.textPrimary, fontWeight = FontWeight.Bold, fontSize = 14.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        Text(
                            text = if (doc.isPdf && pageCount > 0) "PDF · Page ${currentPageIndex + 1}/$pageCount · ${doc.sizeLabel}" else "${doc.mimeType} · ${doc.sizeLabel}",
                            color = p.accentCyan,
                            fontSize = 11.sp
                        )
                    }
                }
                if (!doc.isPdf) {
                    Row(horizontalArrangement = Arrangement.spacedBy(4.dp), verticalAlignment = Alignment.CenterVertically) {
                        IconButton(
                            onClick = {
                                val cm = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                                cm.setPrimaryClip(ClipData.newPlainText(doc.title, doc.textContent))
                                Toast.makeText(context, "📋 ডকুমেন্টের টেক্সট কপি করা হয়েছে", Toast.LENGTH_SHORT).show()
                            },
                            modifier = Modifier.size(32.dp)
                        ) {
                            Icon(
                                Icons.Default.ContentCopy,
                                contentDescription = "Copy",
                                tint = p.accentCyan,
                                modifier = Modifier.size(17.dp)
                            )
                        }
                        IconButton(
                            onClick = { if (isTtsSpeaking) onStopSpeak() else onSpeakText(doc.textContent) },
                            modifier = Modifier.size(32.dp)
                        ) {
                            Icon(
                                if (isTtsSpeaking) Icons.Default.Stop else Icons.Default.RecordVoiceOver,
                                contentDescription = "Speak",
                                tint = if (isTtsSpeaking) p.dangerText else p.accentGreen,
                                modifier = Modifier.size(18.dp)
                            )
                        }
                        Text(
                            "A+",
                            color = p.textPrimary,
                            fontWeight = FontWeight.Bold,
                            fontSize = 12.sp,
                            modifier = Modifier.clickable { fontSizeSp = (fontSizeSp + 2).coerceAtMost(24) }.padding(6.dp)
                        )
                        Text(
                            if (sepiaTheme) "Theme" else "Sepia",
                            color = Color(0xFFF59E0B),
                            fontWeight = FontWeight.Bold,
                            fontSize = 11.sp,
                            modifier = Modifier.clickable { sepiaTheme = !sepiaTheme }.padding(6.dp)
                        )
                    }
                }
            }

            if (doc.isPdf) {
                Box(
                    modifier = Modifier.weight(1f).fillMaxWidth().padding(10.dp),
                    contentAlignment = Alignment.Center
                ) {
                    when {
                        pdfError != null -> Text(pdfError!!, color = p.dangerText, fontSize = 13.sp)
                        pageBitmap != null -> Image(
                            bitmap = pageBitmap!!,
                            contentDescription = doc.title,
                            contentScale = ContentScale.Fit,
                            modifier = Modifier.fillMaxSize().clip(RoundedCornerShape(12.dp)).background(Color.White)
                        )
                        else -> CircularProgressIndicator(color = p.accentCyan)
                    }
                }
                if (pageCount > 1) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .navigationBarsPadding()
                            .background(p.bottomBarBg)
                            .padding(horizontal = 16.dp, vertical = 10.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        OutlinedButton(
                            onClick = { if (currentPageIndex > 0) currentPageIndex-- },
                            enabled = currentPageIndex > 0
                        ) { Text("Prev", color = p.textPrimary) }
                        Text("Page ${currentPageIndex + 1} / $pageCount", color = p.textPrimary, fontWeight = FontWeight.Bold, fontSize = 12.sp)
                        OutlinedButton(
                            onClick = { if (currentPageIndex + 1 < pageCount) currentPageIndex++ },
                            enabled = currentPageIndex + 1 < pageCount
                        ) { Text("Next", color = p.textPrimary) }
                    }
                }
            } else {
                SelectionContainer {
                    Column(
                        modifier = Modifier
                            .weight(1f)
                            .fillMaxWidth()
                            .verticalScroll(rememberScrollState())
                            .navigationBarsPadding()
                            .padding(16.dp)
                    ) {
                        Text(
                            text = doc.textContent.ifBlank { "(Empty document)" },
                            color = if (sepiaTheme) Color(0xFF3D3122) else p.textPrimary,
                            fontSize = fontSizeSp.sp,
                            lineHeight = (fontSizeSp + 7).sp
                        )
                    }
                }
            }
        }
    }
}

