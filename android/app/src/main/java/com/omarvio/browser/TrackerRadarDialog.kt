package com.omarvio.browser

import android.net.Uri
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import com.omarvio.browser.OmarvioIcons as Icons
import kotlinx.coroutines.delay
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

private data class RadarBlockedEntry(
    val host: String,
    val company: String,
    val category: String,
    val count: Int
)

private fun categoryBadgeColor(category: String, palette: OmarvioUiPalette): Color {
    val c = category.lowercase()
    return when {
        c.contains("malware") || c.contains("phish") -> Color(0xFFFB7185)
        c.contains("fingerprint") || c.contains("fp") -> Color(0xFFC084FC)
        c.contains("heuristic") || c.contains("bounce") -> Color(0xFFF59E0B)
        c.contains("ad") -> Color(0xFF38BDF8)
        c.contains("script") -> Color(0xFF2DD4BF)
        else -> palette.accentGreen
    }
}

@Composable
internal fun TrackerRadarDialog(
    tabId: String,
    currentUrl: String,
    adBlockEnabled: Boolean,
    blockThirdPartyCookies: Boolean,
    httpsOnlyMode: Boolean,
    blockThirdPartyScriptsGlobal: Boolean = false,
    energySaverEnabled: Boolean = false,
    tabs: List<BrowserTabState> = emptyList(),
    activeTabIndex: Int = 0,
    onToggleAdBlock: (Boolean) -> Unit,
    onToggleBlockCookies: (Boolean) -> Unit,
    onToggleHttpsOnly: (Boolean) -> Unit,
    onToggleThirdPartyScriptsGlobal: (Boolean) -> Unit = {},
    onToggleEnergySaver: (Boolean) -> Unit = {},
    onSleepAllBackgroundTabs: () -> Unit = {},
    onSleepTabAt: (Int) -> Unit = {},
    onCloseTabAt: (Int) -> Unit = {},
    onOpenFullSettings: () -> Unit,
    onToggleCompatibility: ((String, Boolean) -> Unit)? = null,
    onDismiss: () -> Unit,
    themeMode: String = AdBlockEngine.themeMode
) {
    val p = rememberAnimatedOmarvioPalette(themeMode)
    val locale = rememberActiveAppLocale()
    val host = remember(currentUrl) {
        try {
            Uri.parse(currentUrl).host?.removePrefix("www.").orEmpty()
        } catch (_: Exception) {
            ""
        }
    }

    var activeSection by remember { mutableIntStateOf(0) } // 0=Live Trackers, 1=Shields, 2=Health & Battery
    var showGlobalScope by remember(host) { mutableStateOf(host.isBlank()) }
    var categoryFilter by remember { mutableStateOf("all") }
    var searchQuery by remember { mutableStateOf("") }
    var siteAllowed by remember(host) { mutableStateOf(host.isNotBlank() && AdBlockEngine.isCompatibilityModeEnabled(host)) }
    var refreshTick by remember { mutableIntStateOf(0) }

    val liveTabBlocked by AdBlockEngine.activeTabBlockedCountFlow.collectAsState()
    val liveGlobalBlocked by AdBlockEngine.blockedCountFlow.collectAsState()
    val liveTabFp by AdBlockEngine.activeTabFingerprintCountFlow.collectAsState()
    val liveTotalFp by AdBlockEngine.fingerprintAttemptCountFlow.collectAsState()
    val liveEvents by AdBlockEngine.shieldEventsFlow.collectAsState()

    var trackerSparkline by remember { mutableStateOf(AdBlockEngine.getRecentTrackerHitsSeries(24)) }
    LaunchedEffect(liveGlobalBlocked, liveTotalFp, refreshTick) {
        trackerSparkline = AdBlockEngine.getRecentTrackerHitsSeries(24)
    }
    LaunchedEffect(Unit) {
        while (true) {
            delay(5000L)
            trackerSparkline = AdBlockEngine.getRecentTrackerHitsSeries(24)
        }
    }

    val useGlobal = showGlobalScope || host.isBlank()
    val reportObj = remember(tabId, useGlobal, adBlockEnabled, siteAllowed, refreshTick, liveTabBlocked, liveGlobalBlocked, liveTabFp, liveTotalFp) {
        try {
            val rawJson = if (useGlobal) {
                AdBlockEngine.getGlobalTrackerReportJson()
            } else {
                AdBlockEngine.getTabTrackerReportJson(tabId)
            }
            JSONObject(rawJson)
        } catch (_: Exception) {
            JSONObject()
        }
    }

    val grade = reportObj.optString("grade", "A+")
    val score = reportObj.optInt("score", 100)
    val totalBlocked = reportObj.optInt("totalBlocked", 0)
    val fpCount = reportObj.optInt("fingerprintCount", if (useGlobal) liveTotalFp else liveTabFp)
    val heuristicBlocked = reportObj.optInt("heuristicBlockedCount", 0)
    val entriesList = remember(reportObj) {
        val arr = reportObj.optJSONArray("entries")
        buildList {
            if (arr != null) {
                for (i in 0 until arr.length()) {
                    val o = arr.optJSONObject(i) ?: continue
                    add(
                        RadarBlockedEntry(
                            host = o.optString("host", "unknown"),
                            company = o.optString("company", "Third-Party"),
                            category = o.optString("category", "tracker"),
                            count = o.optInt("count", 1)
                        )
                    )
                }
            }
        }
    }

    val queryClean = searchQuery.trim().lowercase()
    fun matchesFilter(cat: String, itemHost: String, extraText: String): Boolean {
        val c = cat.lowercase()
        val catOk = when (categoryFilter) {
            "ad" -> c.contains("ad")
            "tracker" -> c.contains("tracker") || c.contains("analytics") || c.contains("social")
            "fp" -> c.contains("fingerprint")
            "heuristic" -> c.contains("heuristic") || c.contains("bounce") || c.contains("script") || c.contains("malware")
            else -> true
        }
        if (!catOk) return false
        if (queryClean.isEmpty()) return true
        return itemHost.lowercase().contains(queryClean) ||
            extraText.lowercase().contains(queryClean) ||
            c.contains(queryClean)
    }

    val filteredTargets = remember(entriesList, categoryFilter, queryClean) {
        entriesList.filter { matchesFilter(it.category, it.host, it.company) }
    }
    val filteredEvents = remember(liveEvents, tabId, useGlobal, categoryFilter, queryClean) {
        liveEvents.filter { ev ->
            val scopeOk = useGlobal || ev.tabId == tabId
            scopeOk && matchesFilter(ev.category, ev.host, ev.detail)
        }.take(50)
    }
    val timeFormatter = remember { SimpleDateFormat("HH:mm:ss", Locale.US) }

    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(usePlatformDefaultWidth = false)
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth(0.95f)
                .fillMaxHeight(0.89f)
                .clip(RoundedCornerShape(24.dp))
                .background(p.sheetBg)
                .border(1.dp, p.border, RoundedCornerShape(24.dp))
                .padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            // Header
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                    modifier = Modifier.weight(1f)
                ) {
                    Box(
                        modifier = Modifier
                            .size(44.dp)
                            .clip(RoundedCornerShape(14.dp))
                            .background(p.accentGreenBg),
                        contentAlignment = Alignment.Center
                    ) {
                        Text(grade, color = p.accentGreenText, fontWeight = FontWeight.ExtraBold, fontSize = 18.sp)
                    }
                    Column {
                        Text(
                            "${locale.t("radar_title")} · $score/100",
                            color = p.textPrimary,
                            fontWeight = FontWeight.Bold,
                            fontSize = 15.5.sp
                        )
                        Text(
                            text = if (useGlobal) {
                                "${locale.t("radar_all_tabs")} · $totalBlocked ${locale.t("menu_blocked")} · $liveTotalFp FP"
                            } else {
                                "$host · $totalBlocked ${locale.t("menu_blocked")} · $fpCount FP"
                            },
                            color = p.textMuted,
                            fontSize = 11.sp,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                }
                Row(verticalAlignment = Alignment.CenterVertically) {
                    TextButton(
                        onClick = {
                            AdBlockEngine.clearAllTrackerLogs()
                            refreshTick += 1
                        }
                    ) {
                        Text(locale.t("reset"), color = Color(0xFFFB7185), fontSize = 11.5.sp, fontWeight = FontWeight.Bold)
                    }
                    IconButton(onClick = onDismiss, modifier = Modifier.size(32.dp)) {
                        Icon(Icons.Default.Close, contentDescription = locale.t("close"), tint = p.textMuted)
                    }
                }
            }

            // 3 Dedicated Tabs
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(12.dp))
                    .background(p.cardBg)
                    .border(1.dp, p.border, RoundedCornerShape(12.dp))
                    .padding(4.dp),
                horizontalArrangement = Arrangement.spacedBy(4.dp)
            ) {
                val sections = listOf(
                    "${locale.t("radar_tab_live")} ($totalBlocked)",
                    locale.t("radar_tab_shields"),
                    locale.t("radar_tab_health")
                )
                sections.forEachIndexed { idx, label ->
                    val selected = activeSection == idx
                    Box(
                        modifier = Modifier
                            .weight(1f)
                            .clip(RoundedCornerShape(9.dp))
                            .background(if (selected) p.accentCyan.copy(alpha = 0.2f) else Color.Transparent)
                            .border(
                                width = 1.dp,
                                color = if (selected) p.accentCyan.copy(alpha = 0.65f) else Color.Transparent,
                                shape = RoundedCornerShape(9.dp)
                            )
                            .clickable { activeSection = idx }
                            .padding(vertical = 8.dp, horizontal = 4.dp),
                        contentAlignment = Alignment.Center
                    ) {
                        Text(
                            text = label,
                            color = if (selected) p.accentCyan else p.textMuted,
                            fontSize = 10.5.sp,
                            fontWeight = FontWeight.Bold,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                }
            }

            when (activeSection) {
                0 -> {
                    // KPI Summary Strip
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        RadarStatCard(locale.t("radar_blocked_kpi"), "$liveGlobalBlocked", locale.t("radar_session_sub"), p.accentGreen, p, Modifier.weight(1f))
                        RadarStatCard(locale.t("radar_fp_kpi"), "$fpCount", "${locale.t("radar_session_sub")} $liveTotalFp", Color(0xFFC084FC), p, Modifier.weight(1f))
                        RadarStatCard(locale.t("radar_heuristic_kpi"), "$heuristicBlocked", locale.t("radar_auto_block"), Color(0xFFF59E0B), p, Modifier.weight(1f))
                    }

                    // Live 24s Activity Sparkline + Scope Toggle
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(12.dp))
                            .background(p.cardBg)
                            .border(1.dp, p.border, RoundedCornerShape(12.dp))
                            .padding(horizontal = 10.dp, vertical = 8.dp),
                        verticalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                locale.t("radar_sparkline_title"),
                                color = p.accentCyan,
                                fontSize = 10.sp,
                                fontWeight = FontWeight.Bold
                            )
                            if (host.isNotBlank()) {
                                Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                                    listOf(false to locale.t("radar_this_tab"), true to locale.t("radar_all_tabs")).forEach { (isGlob, lbl) ->
                                        val sel = showGlobalScope == isGlob
                                        Text(
                                            text = lbl,
                                            color = if (sel) p.accentTextOnCyan else p.textMuted,
                                            fontSize = 9.5.sp,
                                            fontWeight = FontWeight.Bold,
                                            modifier = Modifier
                                                .clip(RoundedCornerShape(6.dp))
                                                .background(if (sel) p.accentCyan else p.cardBgAlt)
                                                .clickable { showGlobalScope = isGlob }
                                                .padding(horizontal = 7.dp, vertical = 3.dp)
                                        )
                                    }
                                }
                            }
                        }
                        val barColor = p.accentCyan
                        val baselineColor = p.border
                        val hasAnyHits = trackerSparkline.any { it > 0 }
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(42.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            Canvas(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(40.dp)
                            ) {
                                val w = size.width
                                val h = size.height
                                if (w <= 0f || h <= 0f) return@Canvas
                                drawLine(
                                    baselineColor.copy(alpha = 0.6f),
                                    Offset(0f, h - 1.dp.toPx()),
                                    Offset(w, h - 1.dp.toPx()),
                                    strokeWidth = 1.dp.toPx()
                                )
                                val maxVal = (trackerSparkline.maxOrNull() ?: 1).coerceAtLeast(3).toFloat()
                                val count = trackerSparkline.size.coerceAtLeast(1)
                                val step = w / count.toFloat()
                                trackerSparkline.forEachIndexed { idx, hits ->
                                    val frac = (hits.toFloat() / maxVal).coerceIn(0f, 1f)
                                    val barH = if (hits > 0) (frac * (h - 4.dp.toPx())).coerceAtLeast(5.dp.toPx()) else 2.5.dp.toPx()
                                    drawRoundRect(
                                        color = if (hits > 0) barColor else baselineColor.copy(alpha = 0.45f),
                                        topLeft = Offset(idx * step + step * 0.2f, h - barH),
                                        size = Size((step * 0.6f).coerceAtLeast(2.dp.toPx()), barH),
                                        cornerRadius = CornerRadius(3f, 3f)
                                    )
                                }
                            }
                            if (!hasAnyHits) {
                                Text(
                                    text = locale.t("radar_sparkline_idle"),
                                    color = p.textMuted,
                                    fontSize = 10.sp,
                                    fontWeight = FontWeight.Medium
                                )
                            }
                        }
                    }

                    // Search + Category Filter Chips
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(10.dp))
                            .background(p.cardBg)
                            .border(1.dp, p.border, RoundedCornerShape(10.dp))
                            .padding(horizontal = 10.dp, vertical = 7.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Icon(Icons.Default.Search, contentDescription = null, tint = p.textMuted, modifier = Modifier.size(16.dp))
                        BasicTextField(
                            value = searchQuery,
                            onValueChange = { searchQuery = it },
                            singleLine = true,
                            textStyle = TextStyle(color = p.textPrimary, fontSize = 12.sp),
                            cursorBrush = SolidColor(p.accentCyan),
                            modifier = Modifier.weight(1f),
                            decorationBox = { inner ->
                                if (searchQuery.isEmpty()) {
                                    Text(locale.t("radar_search_hint"), color = p.textMuted, fontSize = 12.sp)
                                }
                                inner()
                            }
                        )
                        if (searchQuery.isNotEmpty()) {
                            Icon(
                                Icons.Default.Close,
                                contentDescription = "Clear",
                                tint = p.textMuted,
                                modifier = Modifier.size(16.dp).clickable { searchQuery = "" }
                            )
                        }
                    }

                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        val filters = listOf(
                            "all" to locale.t("radar_filter_all"),
                            "ad" to locale.t("radar_filter_ad"),
                            "tracker" to locale.t("radar_filter_tracker"),
                            "fp" to locale.t("radar_filter_fp"),
                            "heuristic" to locale.t("radar_filter_heuristic")
                        )
                        filters.forEach { (key, label) ->
                            val selected = categoryFilter == key
                            Text(
                                text = label,
                                color = if (selected) p.accentTextOnCyan else p.textSecondary,
                                fontSize = 10.5.sp,
                                fontWeight = FontWeight.Bold,
                                modifier = Modifier
                                    .clip(RoundedCornerShape(8.dp))
                                    .background(if (selected) p.accentCyan else p.cardBg)
                                    .border(1.dp, if (selected) p.accentCyan else p.border, RoundedCornerShape(8.dp))
                                    .clickable { categoryFilter = key }
                                    .padding(horizontal = 10.dp, vertical = 5.dp)
                            )
                        }
                    }

                    // SEPARATE TABLE 1 (Who Is Tracking) + SEPARATE TABLE 2 (Live Event Log)
                    LazyColumn(
                        modifier = Modifier
                            .fillMaxWidth()
                            .weight(1f),
                        verticalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        item(key = "threat_map_box") {
                            TrackerThreatMapView(
                                hosts = filteredTargets.map { it.host to it.count },
                                palette = p,
                                locale = locale
                            )
                        }
                        // Table 1 Container
                        item(key = "table1_box") {
                            Column(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(14.dp))
                                    .background(p.cardBg)
                                    .border(1.dp, p.accentCyan.copy(alpha = 0.35f), RoundedCornerShape(14.dp))
                            ) {
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .background(p.accentCyan.copy(alpha = 0.12f))
                                        .padding(horizontal = 12.dp, vertical = 8.dp),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Text(
                                        text = "${locale.t("radar_table_who")} (${filteredTargets.size})",
                                        color = p.accentCyan,
                                        fontSize = 11.sp,
                                        fontWeight = FontWeight.ExtraBold
                                    )
                                    Text(
                                        text = locale.t("radar_col_hits"),
                                        color = p.textMuted,
                                        fontSize = 9.5.sp,
                                        fontWeight = FontWeight.Bold
                                    )
                                }
                                HorizontalDivider(color = p.border)
                                if (filteredTargets.isEmpty()) {
                                    Text(
                                        text = if (queryClean.isNotEmpty() || categoryFilter != "all") {
                                            locale.t("radar_empty_filtered")
                                        } else {
                                            locale.t("radar_empty_who")
                                        },
                                        color = p.textMuted,
                                        fontSize = 11.sp,
                                        modifier = Modifier.padding(12.dp)
                                    )
                                } else {
                                    filteredTargets.forEachIndexed { idx, item ->
                                        val badgeColor = categoryBadgeColor(item.category, p)
                                        val rep = remember(item.host) { TrackerReputationRegistry.lookup(item.host) }
                                        Column(
                                            modifier = Modifier
                                                .fillMaxWidth()
                                                .padding(horizontal = 12.dp, vertical = 8.dp),
                                            verticalArrangement = Arrangement.spacedBy(3.dp)
                                        ) {
                                            Row(
                                                modifier = Modifier.fillMaxWidth(),
                                                horizontalArrangement = Arrangement.SpaceBetween,
                                                verticalAlignment = Alignment.CenterVertically
                                            ) {
                                                Text(
                                                    text = item.host,
                                                    color = p.textPrimary,
                                                    fontSize = 12.sp,
                                                    fontWeight = FontWeight.Bold,
                                                    maxLines = 1,
                                                    overflow = TextOverflow.Ellipsis,
                                                    modifier = Modifier.weight(1f).padding(end = 8.dp)
                                                )
                                                Text(
                                                    text = "${item.count}×",
                                                    color = p.accentGreen,
                                                    fontSize = 11.5.sp,
                                                    fontWeight = FontWeight.ExtraBold
                                                )
                                            }
                                            Row(
                                                horizontalArrangement = Arrangement.spacedBy(6.dp),
                                                verticalAlignment = Alignment.CenterVertically
                                            ) {
                                                Text(
                                                    text = item.category.uppercase(Locale.US),
                                                    color = badgeColor,
                                                    fontSize = 9.sp,
                                                    fontWeight = FontWeight.Bold,
                                                    modifier = Modifier
                                                        .clip(RoundedCornerShape(4.dp))
                                                        .background(badgeColor.copy(alpha = 0.16f))
                                                        .padding(horizontal = 5.dp, vertical = 1.dp)
                                                )
                                                Text(
                                                    text = "${rep.countryCode} · Risk ${rep.riskScore}",
                                                    color = if (rep.riskScore >= 85) Color(0xFFEF4444) else Color(0xFFF59E0B),
                                                    fontSize = 9.sp,
                                                    fontWeight = FontWeight.Bold,
                                                    modifier = Modifier
                                                        .clip(RoundedCornerShape(4.dp))
                                                        .background((if (rep.riskScore >= 85) Color(0xFFEF4444) else Color(0xFFF59E0B)).copy(alpha = 0.14f))
                                                        .padding(horizontal = 5.dp, vertical = 1.dp)
                                                )
                                                Text(
                                                    text = if (item.company.isNotBlank() && item.company != "Unknown") item.company else rep.parent,
                                                    color = p.textSecondary,
                                                    fontSize = 10.sp,
                                                    maxLines = 1,
                                                    overflow = TextOverflow.Ellipsis
                                                )
                                            }
                                            Text(
                                                text = "${locale.t("radar_col_reason")}: ${TrackerShieldReasons.explainTracker(item.category, "", locale)}",
                                                color = p.textMuted,
                                                fontSize = 10.sp,
                                                lineHeight = 13.5.sp
                                            )
                                        }
                                        if (idx < filteredTargets.lastIndex) {
                                            HorizontalDivider(color = p.border.copy(alpha = 0.55f))
                                        }
                                    }
                                }
                            }
                        }

                        // Table 2 Container
                        item(key = "table2_box") {
                            Column(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(14.dp))
                                    .background(p.cardBg)
                                    .border(1.dp, p.accentGreen.copy(alpha = 0.35f), RoundedCornerShape(14.dp))
                            ) {
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .background(p.accentGreen.copy(alpha = 0.12f))
                                        .padding(horizontal = 12.dp, vertical = 8.dp),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Text(
                                        text = "${locale.t("radar_table_log")} (${filteredEvents.size})",
                                        color = p.accentGreen,
                                        fontSize = 11.sp,
                                        fontWeight = FontWeight.ExtraBold
                                    )
                                    Text(
                                        text = locale.t("radar_col_time"),
                                        color = p.textMuted,
                                        fontSize = 9.5.sp,
                                        fontWeight = FontWeight.Bold
                                    )
                                }
                                HorizontalDivider(color = p.border)
                                if (filteredEvents.isEmpty()) {
                                    Text(
                                        text = locale.t("radar_empty_log"),
                                        color = p.textMuted,
                                        fontSize = 11.sp,
                                        modifier = Modifier.padding(12.dp)
                                    )
                                } else {
                                    filteredEvents.forEachIndexed { idx, ev ->
                                        val badgeColor = categoryBadgeColor(ev.category, p)
                                        Column(
                                            modifier = Modifier
                                                .fillMaxWidth()
                                                .padding(horizontal = 12.dp, vertical = 7.dp),
                                            verticalArrangement = Arrangement.spacedBy(3.dp)
                                        ) {
                                            Row(
                                                modifier = Modifier.fillMaxWidth(),
                                                horizontalArrangement = Arrangement.SpaceBetween,
                                                verticalAlignment = Alignment.CenterVertically
                                            ) {
                                                Row(
                                                    verticalAlignment = Alignment.CenterVertically,
                                                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                                                    modifier = Modifier.weight(1f).padding(end = 6.dp)
                                                ) {
                                                    Text(
                                                        text = ev.category.uppercase(Locale.US),
                                                        color = badgeColor,
                                                        fontSize = 8.5.sp,
                                                        fontWeight = FontWeight.Bold,
                                                        modifier = Modifier
                                                            .clip(RoundedCornerShape(4.dp))
                                                            .background(badgeColor.copy(alpha = 0.16f))
                                                            .padding(horizontal = 5.dp, vertical = 1.dp)
                                                    )
                                                    Text(
                                                        text = ev.host,
                                                        color = p.textPrimary,
                                                        fontSize = 11.5.sp,
                                                        fontWeight = FontWeight.SemiBold,
                                                        maxLines = 1,
                                                        overflow = TextOverflow.Ellipsis
                                                    )
                                                }
                                                Text(
                                                    text = timeFormatter.format(Date(ev.timestampMs)),
                                                    color = p.textMuted,
                                                    fontSize = 9.5.sp,
                                                    fontWeight = FontWeight.SemiBold
                                                )
                                            }
                                            Text(
                                                text = "${locale.t("radar_col_reason")}: ${TrackerShieldReasons.explainTracker(ev.category, ev.detail, locale)}",
                                                color = p.textMuted,
                                                fontSize = 10.sp,
                                                lineHeight = 13.5.sp
                                            )
                                        }
                                        if (idx < filteredEvents.lastIndex) {
                                            HorizontalDivider(color = p.border.copy(alpha = 0.5f))
                                        }
                                    }
                                }
                            }
                        }
                    }
                }

                1 -> {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .weight(1f)
                            .verticalScroll(rememberScrollState()),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        if (host.isNotBlank()) {
                            NativeSettingToggleRow(
                                icon = Icons.Default.Shield,
                                title = if (locale.isBangla) "কম্প্যাটিবিলিটি মোড · $host" else "Compatibility Mode · $host",
                                subtitle = if (siteAllowed) {
                                    if (locale.isBangla) "এই সাইটের জন্য শিথিল শিল্ড সক্রিয় (কুকি, Chameleon ও হিউরিস্টিক বন্ধ)" else "Relaxed shields active (3P cookies, Chameleon, ETag/Referer & heuristic off for this site)"
                                } else {
                                    locale.t("radar_allow_site_sub")
                                },
                                whenOffNote = if (locale.isBangla) "Google Maps, Microsoft, AI লগইন বা মিডিয়া না খুললে চালু করুন" else "Turn ON if Google Maps, Microsoft, AI logins, or media break on this site",
                                checked = siteAllowed,
                                palette = p,
                                onCheckedChange = { allow ->
                                    siteAllowed = allow
                                    if (onToggleCompatibility != null) {
                                        onToggleCompatibility.invoke(host, allow)
                                    } else {
                                        AdBlockEngine.setCompatibilityMode(host, allow)
                                    }
                                    refreshTick += 1
                                }
                            )
                        }
                        PermissionFirewallAndPersonaSection(
                            palette = p,
                            locale = locale
                        )
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(12.dp))
                                .background(p.cardBg)
                                .border(1.dp, p.activeBorder.copy(alpha = 0.45f), RoundedCornerShape(12.dp))
                                .padding(12.dp),
                            verticalArrangement = Arrangement.spacedBy(4.dp)
                        ) {
                            Text(
                                text = if (locale.isBangla) "সকল ৩৮টি প্রাইভেসি শিল্ড এক জায়গায়" else "All 38 Privacy Shields in One Place",
                                color = p.accentCyan,
                                fontSize = 12.sp,
                                fontWeight = FontWeight.Bold
                            )
                            Text(
                                text = if (locale.isBangla) {
                                    "ডুপ্লিকেট এড়াতে মূল অ্যাড-ব্লক, কুকি, HTTPS-Only এবং উন্নত L29–L38 শিল্ড সেটিংস মেনুর প্রথম দিকে একসাথে রাখা হয়েছে।"
                                } else {
                                    "To avoid duplicates, all core and advanced (L1–L38) shield toggles are unified near the top of Settings."
                                },
                                color = p.textSecondary,
                                fontSize = 11.sp,
                                lineHeight = 15.sp
                            )
                        }
                        Text(
                            text = locale.t("radar_shields_tip"),
                            color = p.textMuted,
                            fontSize = 11.sp,
                            modifier = Modifier.padding(top = 6.dp)
                        )
                    }
                }

                else -> {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .weight(1f)
                            .verticalScroll(rememberScrollState()),
                        verticalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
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
                    }
                }
            }

            Button(
                onClick = { onDismiss(); onOpenFullSettings() },
                colors = ButtonDefaults.buttonColors(containerColor = p.accentCyan, contentColor = p.accentTextOnCyan),
                shape = RoundedCornerShape(12.dp),
                modifier = Modifier.fillMaxWidth()
            ) {
                Text(locale.t("radar_open_settings"), fontWeight = FontWeight.Bold, fontSize = 12.5.sp)
            }
        }
    }
}

@Composable
private fun RadarStatCard(
    title: String,
    value: String,
    subtitle: String,
    accent: Color,
    palette: OmarvioUiPalette,
    modifier: Modifier = Modifier
) {
    Column(
        modifier = modifier
            .clip(RoundedCornerShape(12.dp))
            .background(palette.cardBg)
            .border(1.dp, accent.copy(alpha = 0.35f), RoundedCornerShape(12.dp))
            .padding(horizontal = 10.dp, vertical = 8.dp),
        verticalArrangement = Arrangement.spacedBy(2.dp)
    ) {
        Text(title, color = accent, fontSize = 9.5.sp, fontWeight = FontWeight.Bold, maxLines = 1)
        Text(value, color = palette.textPrimary, fontSize = 15.sp, fontWeight = FontWeight.ExtraBold, maxLines = 1)
        Text(subtitle, color = palette.textMuted, fontSize = 9.5.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
    }
}
