package com.omarvio.browser

import android.app.ActivityManager
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.os.BatteryManager
import android.os.Build
import android.os.PowerManager
import android.os.Process
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.withContext
import java.util.Locale

internal data class LiveSystemVitalsSample(
    val heapMb: Int = 0,
    val pssMb: Int = 0,
    val availMb: Int = 0,
    val totalMb: Int = 1,
    val usedPct: Float = 0f,
    val batteryPct: Int = 100,
    val batteryCharging: Boolean = false,
    val batteryTempC: Float = 0f,
    val batteryVoltageV: Float = 0f,
    val batteryHealthText: String = "Good",
    val thermalLevel: Int = 0,
    val thermalStatusLabel: String = "Cool",
    val trackerHistory: List<Int> = emptyList()
)

@Composable
internal fun NativeSettingsHealthGraph(
    tabs: List<BrowserTabState>,
    activeTabIndex: Int,
    energySaverEnabled: Boolean,
    onToggleEnergySaver: (Boolean) -> Unit,
    onSleepAllBackgroundTabs: () -> Unit,
    onSleepTabAt: (Int) -> Unit,
    onCloseTabAt: (Int) -> Unit,
    palette: OmarvioUiPalette,
    showEnergySaverToggle: Boolean = true,
    showTabList: Boolean = true
) {
    val context = LocalContext.current
    val p = palette

    var vitals by remember {
        mutableStateOf(
            LiveSystemVitalsSample(
                trackerHistory = AdBlockEngine.getRecentTrackerHitsSeries(24)
            )
        )
    }
    val ramHistory = remember { mutableStateListOf<Float>() }
    val tempHistory = remember { mutableStateListOf<Float>() }
    val liveBlockedSession by AdBlockEngine.blockedCountFlow.collectAsState()

    // Runs strictly off the Main thread (Dispatchers.IO) to prevent ANR stalls & CPU heating
    LaunchedEffect(Unit) {
        val appContext = context.applicationContext
        val actMgr = appContext.getSystemService(Context.ACTIVITY_SERVICE) as? ActivityManager
        val bm = appContext.getSystemService(Context.BATTERY_SERVICE) as? BatteryManager
        val pm = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            appContext.getSystemService(Context.POWER_SERVICE) as? PowerManager
        } else null
        val batFilter = IntentFilter(Intent.ACTION_BATTERY_CHANGED)
        val myPid = intArrayOf(Process.myPid())

        while (true) {
            try {
                val sample = withContext(Dispatchers.IO) {
                    val memInfo = ActivityManager.MemoryInfo()
                    actMgr?.getMemoryInfo(memInfo)
                    val rt = Runtime.getRuntime()
                    val heapMb = ((rt.totalMemory() - rt.freeMemory()) / (1024L * 1024L)).toInt()
                    val pssKb = actMgr?.getProcessMemoryInfo(myPid)?.firstOrNull()?.totalPss ?: 0
                    val pssMb = if (pssKb > 0) pssKb / 1024 else heapMb
                    val availMb = (memInfo.availMem / (1024L * 1024L)).toInt()
                    val totalMb = (memInfo.totalMem / (1024L * 1024L)).coerceAtLeast(1L).toInt()
                    val usedPct = (((totalMb - availMb).toFloat() / totalMb.toFloat()) * 100f).coerceIn(5f, 100f)

                    val batIntent = appContext.registerReceiver(null, batFilter)
                    val status = batIntent?.getIntExtra(BatteryManager.EXTRA_STATUS, -1) ?: -1
                    val charging = status == BatteryManager.BATTERY_STATUS_CHARGING ||
                        status == BatteryManager.BATTERY_STATUS_FULL
                    val pct = bm?.getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY)?.takeIf { it in 0..100 }
                        ?: run {
                            val lvl = batIntent?.getIntExtra(BatteryManager.EXTRA_LEVEL, -1) ?: -1
                            val sc = batIntent?.getIntExtra(BatteryManager.EXTRA_SCALE, 100) ?: 100
                            if (lvl >= 0 && sc > 0) ((lvl * 100) / sc).coerceIn(0, 100) else 100
                        }
                    val tTenths = batIntent?.getIntExtra(BatteryManager.EXTRA_TEMPERATURE, 0) ?: 0
                    val tempC = tTenths / 10f
                    val vMv = batIntent?.getIntExtra(BatteryManager.EXTRA_VOLTAGE, 0) ?: 0
                    val voltageV = vMv / 1000f
                    val hCode = batIntent?.getIntExtra(
                        BatteryManager.EXTRA_HEALTH,
                        BatteryManager.BATTERY_HEALTH_UNKNOWN
                    ) ?: BatteryManager.BATTERY_HEALTH_UNKNOWN
                    val healthText = when (hCode) {
                        BatteryManager.BATTERY_HEALTH_GOOD -> "Good"
                        BatteryManager.BATTERY_HEALTH_OVERHEAT -> "Overheat"
                        BatteryManager.BATTERY_HEALTH_DEAD -> "Dead"
                        BatteryManager.BATTERY_HEALTH_OVER_VOLTAGE -> "Over Volt"
                        BatteryManager.BATTERY_HEALTH_COLD -> "Cold"
                        else -> "Healthy"
                    }
                    val thStatus = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                        pm?.currentThermalStatus ?: 0
                    } else 0
                    val thermalLabel = when {
                        thStatus >= 4 -> "Critical"
                        thStatus == 3 -> "Severe"
                        thStatus == 2 || tempC >= 42f -> "Warm"
                        thStatus == 1 || tempC >= 38f -> "Moderate"
                        else -> "Cool"
                    }

                    LiveSystemVitalsSample(
                        heapMb = heapMb,
                        pssMb = pssMb,
                        availMb = availMb,
                        totalMb = totalMb,
                        usedPct = usedPct,
                        batteryPct = pct,
                        batteryCharging = charging,
                        batteryTempC = tempC,
                        batteryVoltageV = voltageV,
                        batteryHealthText = healthText,
                        thermalLevel = thStatus,
                        thermalStatusLabel = thermalLabel,
                        trackerHistory = AdBlockEngine.getRecentTrackerHitsSeries(24)
                    )
                }

                vitals = sample
                if (ramHistory.isEmpty()) repeat(23) { ramHistory.add(sample.usedPct) }
                ramHistory.add(sample.usedPct)
                while (ramHistory.size > 24) ramHistory.removeAt(0)

                val normalizedTemp = if (sample.batteryTempC > 0f) sample.batteryTempC else 30f
                if (tempHistory.isEmpty()) repeat(23) { tempHistory.add(normalizedTemp) }
                tempHistory.add(normalizedTemp)
                while (tempHistory.size > 24) tempHistory.removeAt(0)
            } catch (_: Exception) {
            }
            delay(2500L)
        }
    }

    val sleepingTabsCount = tabs.count { it.url.isNotBlank() && it.isSleeping }
    val activeLoadedCount = tabs.count { it.url.isNotBlank() && !it.isSleeping }
    val ramUsedPct = if (vitals.totalMb > 0) {
        (((vitals.totalMb - vitals.availMb).toFloat() / vitals.totalMb.toFloat()) * 100f).coerceIn(0f, 100f)
    } else 0f
    val availGb = vitals.availMb / 1024f
    val totalGb = vitals.totalMb / 1024f
    val tempColor = when {
        vitals.batteryTempC >= 42f || vitals.thermalLevel >= 3 -> Color(0xFFFB7185)
        vitals.batteryTempC >= 38f || vitals.thermalLevel == 2 -> Color(0xFFF59E0B)
        else -> p.accentGreen
    }

    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        if (showEnergySaverToggle) {
            NativeSettingToggleRow(
                icon = OmarvioIcons.Default.BatteryChargingFull,
                title = "Energy Saver Mode",
                subtitle = "স্লিপিং ট্যাবের ব্যাকগ্রাউন্ড প্রসেস সীমিত করে ও রেন্ডারিং থ্রটল করে",
                checked = energySaverEnabled,
                palette = p,
                onCheckedChange = onToggleEnergySaver
            )
        }

        Column(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(14.dp))
                .background(p.cardBg)
                .border(1.dp, p.accentGreen.copy(alpha = 0.35f), RoundedCornerShape(14.dp))
                .padding(12.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            // Non-truncating 2-column Battery & RAM cards
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Column(
                    modifier = Modifier
                        .weight(1f)
                        .clip(RoundedCornerShape(10.dp))
                        .background(p.cardBgAlt)
                        .border(1.dp, p.border, RoundedCornerShape(10.dp))
                        .padding(horizontal = 10.dp, vertical = 9.dp),
                    verticalArrangement = Arrangement.spacedBy(3.dp)
                ) {
                    Text("BATTERY HEALTH", color = p.accentCyan, fontSize = 9.5.sp, fontWeight = FontWeight.Bold)
                    Text(
                        text = "${vitals.batteryPct}% · ${if (vitals.batteryCharging) "⚡ চার্জিং" else vitals.batteryHealthText}",
                        color = p.textPrimary,
                        fontSize = 12.5.sp,
                        fontWeight = FontWeight.Bold,
                        maxLines = 1
                    )
                    Text(
                        text = String.format(Locale.US, "%.1f°C · %.2fV", vitals.batteryTempC, vitals.batteryVoltageV),
                        color = tempColor,
                        fontSize = 10.5.sp,
                        fontWeight = FontWeight.SemiBold,
                        maxLines = 1
                    )
                    Text(
                        text = "তাপমাত্রা: ${vitals.thermalStatusLabel}",
                        color = tempColor,
                        fontSize = 10.sp,
                        maxLines = 1
                    )
                }

                Column(
                    modifier = Modifier
                        .weight(1f)
                        .clip(RoundedCornerShape(10.dp))
                        .background(p.cardBgAlt)
                        .border(1.dp, p.border, RoundedCornerShape(10.dp))
                        .padding(horizontal = 10.dp, vertical = 9.dp),
                    verticalArrangement = Arrangement.spacedBy(3.dp)
                ) {
                    Text("RAM & PROCESS", color = p.accentGreen, fontSize = 9.5.sp, fontWeight = FontWeight.Bold)
                    Text(
                        text = "${vitals.processPssLabel()}",
                        color = p.textPrimary,
                        fontSize = 12.5.sp,
                        fontWeight = FontWeight.Bold,
                        maxLines = 1
                    )
                    Text(
                        text = "Heap: ${vitals.heapMb} MB",
                        color = p.textSecondary,
                        fontSize = 10.5.sp,
                        fontWeight = FontWeight.SemiBold,
                        maxLines = 1
                    )
                    Text(
                        text = String.format(Locale.US, "ফ্রি %.1f/%.1f GB (%d%%)", availGb, totalGb, ramUsedPct.toInt()),
                        color = p.textMuted,
                        fontSize = 10.sp,
                        maxLines = 1
                    )
                }
            }

            // Real-time 3-metric live monitor graph: RAM %, Battery Temp °C, Live Tracker Blocks
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(10.dp))
                    .background(p.cardBgAlt)
                    .border(1.dp, p.border, RoundedCornerShape(10.dp))
                    .padding(horizontal = 10.dp, vertical = 9.dp),
                verticalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text("লাইভ হেলথ ও ট্র্যাকার গ্রাফ", color = p.textPrimary, fontSize = 11.5.sp, fontWeight = FontWeight.Bold)
                    Text("$liveBlockedSession ব্লকড", color = p.accentGreen, fontSize = 10.5.sp, fontWeight = FontWeight.Bold)
                }

                val ramSnapshot = ramHistory.toList()
                val tempSnapshot = tempHistory.toList()
                val trackerSnapshot = vitals.trackerHistory
                val gridColor = p.border
                val ramColor = p.accentCyan
                val tColor = Color(0xFFF59E0B)
                val trkColor = p.accentGreen

                Canvas(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(84.dp)
                        .clip(RoundedCornerShape(8.dp))
                        .background(p.sheetBg.copy(alpha = 0.55f))
                        .padding(horizontal = 4.dp, vertical = 6.dp)
                ) {
                    val w = size.width
                    val h = size.height
                    if (w <= 0f || h <= 0f) return@Canvas
                    listOf(0.25f, 0.5f, 0.75f).forEach { frac ->
                        val y = h * frac
                        drawLine(gridColor.copy(alpha = 0.5f), Offset(0f, y), Offset(w, y), strokeWidth = 1.dp.toPx())
                    }
                    val maxTrk = (trackerSnapshot.maxOrNull() ?: 1).coerceAtLeast(3).toFloat()
                    val nTrk = trackerSnapshot.size.coerceAtLeast(1)
                    val barStep = w / nTrk.toFloat()
                    trackerSnapshot.forEachIndexed { idx, hits ->
                        if (hits > 0) {
                            val barH = ((hits.toFloat() / maxTrk) * (h * 0.85f)).coerceAtLeast(3.dp.toPx())
                            val bx = idx * barStep + barStep * 0.22f
                            val bw = (barStep * 0.56f).coerceAtLeast(2.dp.toPx())
                            drawRoundRect(
                                color = trkColor.copy(alpha = 0.4f),
                                topLeft = Offset(bx, h - barH),
                                size = Size(bw, barH),
                                cornerRadius = CornerRadius(3f, 3f)
                            )
                        }
                    }
                    if (ramSnapshot.size >= 2) {
                        val ramPath = Path()
                        val stepX = w / (ramSnapshot.size - 1).coerceAtLeast(1).toFloat()
                        ramSnapshot.forEachIndexed { i, pct ->
                            val px = i * stepX
                            val py = h - (pct.coerceIn(0f, 100f) / 100f) * h
                            if (i == 0) ramPath.moveTo(px, py) else ramPath.lineTo(px, py)
                        }
                        drawPath(
                            path = ramPath,
                            color = ramColor,
                            style = Stroke(width = 2.dp.toPx(), cap = StrokeCap.Round, join = StrokeJoin.Round)
                        )
                    }
                    if (tempSnapshot.size >= 2) {
                        val tempPath = Path()
                        val stepX = w / (tempSnapshot.size - 1).coerceAtLeast(1).toFloat()
                        tempSnapshot.forEachIndexed { i, tc ->
                            val norm = ((tc - 20f) / 30f).coerceIn(0.05f, 0.98f)
                            val px = i * stepX
                            val py = h - norm * h
                            if (i == 0) tempPath.moveTo(px, py) else tempPath.lineTo(px, py)
                        }
                        drawPath(
                            path = tempPath,
                            color = tColor,
                            style = Stroke(width = 2.dp.toPx(), cap = StrokeCap.Round, join = StrokeJoin.Round)
                        )
                    }
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                        Box(modifier = Modifier.size(8.dp).clip(CircleShape).background(p.accentCyan))
                        Text("RAM ${ramUsedPct.toInt()}%", color = p.textMuted, fontSize = 9.5.sp, fontWeight = FontWeight.SemiBold)
                    }
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                        Box(modifier = Modifier.size(8.dp).clip(CircleShape).background(Color(0xFFF59E0B)))
                        Text(String.format(Locale.US, "Temp %.1f°C", vitals.batteryTempC), color = p.textMuted, fontSize = 9.5.sp, fontWeight = FontWeight.SemiBold)
                    }
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                        Box(modifier = Modifier.size(8.dp).clip(CircleShape).background(p.accentGreen))
                        Text("Trackers/s", color = p.textMuted, fontSize = 9.5.sp, fontWeight = FontWeight.SemiBold)
                    }
                }
            }

            Text(
                "সক্রিয় ট্যাব: $activeLoadedCount · 💤 স্লিপিং ট্যাব: $sleepingTabsCount",
                color = p.textMuted,
                fontSize = 11.sp
            )

            if (showTabList) {
                val hasBackgroundActive = tabs.indices.any { idx ->
                    idx != activeTabIndex && tabs[idx].url.isNotBlank() && !tabs[idx].isSleeping
                }
                if (hasBackgroundActive) {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(10.dp))
                            .background(p.accentGreenBg)
                            .clickable { onSleepAllBackgroundTabs() }
                            .padding(vertical = 9.dp),
                        contentAlignment = Alignment.Center
                    ) {
                        Text("সব ব্যাকগ্রাউন্ড ট্যাব স্লিপ করুন", color = p.accentGreenText, fontSize = 12.sp, fontWeight = FontWeight.Bold)
                    }
                }

                val loadedTabIndices = tabs.indices.filter { tabs[it].url.isNotBlank() }
                loadedTabIndices.forEach { tIdx ->
                    val tItem = tabs[tIdx]
                    val hostLower = tItem.url.lowercase()
                    val estMb = when {
                        tItem.isSleeping -> 0
                        hostLower.contains("youtube") || hostLower.contains("facebook") || hostLower.contains("instagram") -> 115
                        tIdx == activeTabIndex -> 72
                        else -> 58
                    }
                    val isHigh = !tItem.isSleeping && (estMb >= 70 || tIdx == activeTabIndex)
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(10.dp))
                            .background(p.cardBgAlt)
                            .padding(horizontal = 10.dp, vertical = 8.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Column(modifier = Modifier.weight(1f).padding(end = 6.dp)) {
                            Text(
                                text = if (isHigh) "⚡ ${tItem.title}" else if (tItem.isSleeping) "💤 ${tItem.title}" else tItem.title,
                                color = p.textPrimary,
                                fontSize = 12.sp,
                                fontWeight = FontWeight.SemiBold,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                            Text(
                                text = if (tItem.isSleeping) "০ MB · স্লিপিং মোড" else "~${estMb} MB · ${if (isHigh) "High-Energy" else "Active"}",
                                color = if (isHigh) Color(0xFFF59E0B) else p.accentGreen,
                                fontSize = 10.sp
                            )
                        }
                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            if (!tItem.isSleeping) {
                                Text(
                                    "স্লিপ",
                                    color = p.accentGreenText,
                                    fontSize = 11.sp,
                                    fontWeight = FontWeight.Bold,
                                    modifier = Modifier
                                        .clip(RoundedCornerShape(6.dp))
                                        .background(p.accentGreenBg)
                                        .clickable { onSleepTabAt(tIdx) }
                                        .padding(horizontal = 8.dp, vertical = 5.dp)
                                )
                            }
                            Text(
                                "বন্ধ",
                                color = p.dangerText,
                                fontSize = 11.sp,
                                fontWeight = FontWeight.Bold,
                                modifier = Modifier
                                    .clip(RoundedCornerShape(6.dp))
                                    .background(p.dangerBg)
                                    .clickable { onCloseTabAt(tIdx) }
                                    .padding(horizontal = 8.dp, vertical = 5.dp)
                            )
                        }
                    }
                }
            }
        }
    }
}

private fun LiveSystemVitalsSample.processPssLabel(): String = "PSS: ${pssMb} MB"
