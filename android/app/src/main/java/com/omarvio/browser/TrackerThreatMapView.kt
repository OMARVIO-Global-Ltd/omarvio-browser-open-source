package com.omarvio.browser

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

/**
 * Zero-network inline Compose Canvas world threat map for Android Tracker Radar (v2.0.48+).
 * Aggregates blocked tracker country origins & risk scores offline via TrackerReputationRegistry.
 */
@Composable
internal fun TrackerThreatMapView(
    hosts: List<Pair<String, Int>>,
    palette: OmarvioUiPalette,
    locale: ActiveAppLocale
) {
    val ui = remember(locale.code) { V247ShieldsI18n.labels(locale) }
    val hubs = remember(hosts) {
        val counts = LinkedHashMap<String, Pair<Int, Int>>() // country -> (count, maxRisk)
        hosts.forEach { (h, cnt) ->
            val rep = TrackerReputationRegistry.lookup(h)
            val prev = counts[rep.countryCode]
            val total = (prev?.first ?: 0) + cnt.coerceAtLeast(1)
            val maxR = maxOf(prev?.second ?: 0, rep.riskScore)
            counts[rep.countryCode] = total to maxR
        }
        counts.entries.sortedByDescending { it.value.first }.take(6)
    }

    val coords = remember {
        mapOf(
            "US" to (0.22f to 0.38f), "CA" to (0.21f to 0.25f), "GB" to (0.48f to 0.28f),
            "DE" to (0.52f to 0.30f), "FR" to (0.49f to 0.34f), "CZ" to (0.54f to 0.32f),
            "MT" to (0.53f to 0.42f), "CY" to (0.58f to 0.42f), "IL" to (0.59f to 0.44f),
            "RU" to (0.69f to 0.24f), "SG" to (0.78f to 0.62f), "GLOBAL" to (0.50f to 0.76f)
        )
    }

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(14.dp))
            .background(palette.cardBg)
            .border(1.dp, palette.border, RoundedCornerShape(14.dp))
            .padding(10.dp),
        verticalArrangement = Arrangement.spacedBy(6.dp)
    ) {
        Text(
            text = ui.threatMapTitle,
            color = palette.accentCyan,
            fontSize = 11.sp,
            fontWeight = FontWeight.Bold
        )
        Canvas(
            modifier = Modifier
                .fillMaxWidth()
                .height(82.dp)
                .clip(RoundedCornerShape(10.dp))
                .background(palette.cardBgAlt)
        ) {
            val w = size.width
            val h = size.height
            val gridColor = Color(0xFF334155).copy(alpha = 0.35f)
            for (i in 1..3) {
                drawLine(gridColor, Offset(0f, h * i / 4f), Offset(w, h * i / 4f), strokeWidth = 1f)
            }
            for (i in 1..5) {
                drawLine(gridColor, Offset(w * i / 6f, 0f), Offset(w * i / 6f, h), strokeWidth = 1f)
            }
            // Subtle continent silhouettes as lightweight rounded dots/rectangles (zero assets)
            val land = Color(0xFF475569).copy(alpha = 0.35f)
            drawCircle(land, radius = h * 0.24f, center = Offset(w * 0.21f, h * 0.36f))
            drawCircle(land, radius = h * 0.16f, center = Offset(w * 0.29f, h * 0.68f))
            drawCircle(land, radius = h * 0.15f, center = Offset(w * 0.51f, h * 0.32f))
            drawCircle(land, radius = h * 0.20f, center = Offset(w * 0.52f, h * 0.60f))
            drawCircle(land, radius = h * 0.26f, center = Offset(w * 0.74f, h * 0.38f))
            drawCircle(land, radius = h * 0.11f, center = Offset(w * 0.85f, h * 0.74f))

            hubs.forEach { (cc, info) ->
                val xy = coords[cc] ?: (0.50f to 0.76f)
                val dotColor = if (info.second >= 85) Color(0xFFEF4444) else if (info.second >= 70) Color(0xFFF59E0B) else Color(0xFF22D3EE)
                val r = (4f + info.first.coerceAtMost(10)).coerceAtMost(13f)
                drawCircle(dotColor.copy(alpha = 0.28f), radius = r * 1.6f, center = Offset(w * xy.first, h * xy.second))
                drawCircle(dotColor, radius = r, center = Offset(w * xy.first, h * xy.second))
            }
        }
        if (hubs.isNotEmpty()) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(6.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                hubs.take(4).forEach { (cc, info) ->
                    val dotColor = if (info.second >= 85) Color(0xFFEF4444) else Color(0xFFF59E0B)
                    Text(
                        text = "$cc ${info.first}×",
                        color = dotColor,
                        fontSize = 9.5.sp,
                        fontWeight = FontWeight.Bold,
                        modifier = Modifier
                            .clip(RoundedCornerShape(6.dp))
                            .background(dotColor.copy(alpha = 0.14f))
                            .padding(horizontal = 6.dp, vertical = 2.dp)
                    )
                }
            }
        }
    }
}
