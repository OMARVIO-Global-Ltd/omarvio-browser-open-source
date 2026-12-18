package com.omarvio.browser

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.omarvio.browser.OmarvioIcons as Icons

@Composable
internal fun NativeSettingsPolicySection(
    palette: OmarvioUiPalette
) {
    val p = palette
    HorizontalDivider(color = p.border)
    Text(
        "GLOBAL USER GUIDE, TERMS & DATA PROTECTION",
        color = p.accentCyan,
        fontSize = 11.sp,
        fontWeight = FontWeight.Bold
    )

    var expandedPolicySection by remember { mutableStateOf<String?>("guide") }

    PolicyExpandableCard(
        key = "guide",
        icon = Icons.Default.MenuBook,
        accentColor = p.accentCyan,
        title = "Global User Guide & Benefits (নির্দেশিকা ও সুবিধা)",
        body = "Built for worldwide users: network-level EasyList/Privacy Badger blocking, anti-fingerprinting, script blocking, storage isolation, mixed-content blocking, and redirect defense run natively on Android APK and Windows/Linux Desktop.\n• Due to browser sandbox limitations, the Web/PWA version cannot perform network-level ad/tracker blocking, fingerprinting protection, or redirect tracking prevention.\n• Tap Share in any page header or menu to share cleaned links & QR codes.\n• Smart Back steps through history cleanly; Sleeping Tabs & Energy Saver save RAM & battery.",
        isExpanded = expandedPolicySection == "guide",
        onToggle = { expandedPolicySection = if (expandedPolicySection == "guide") null else "guide" },
        p = p
    )

    PolicyExpandableCard(
        key = "privacy",
        icon = Icons.Default.PrivacyTip,
        accentColor = p.accentGreen,
        title = "Data Protection Policy (ডেটা সুরক্ষা)",
        body = "Zero-Telemetry Guarantee: OMARVIO GLOBAL LTD. never logs, sells, or shares browsing history, searches, or device identifiers. Zero ads, zero hidden admin panels.\n• History, bookmarks, downloads, and Biometric/PIN Vault remain strictly on your device.\n• Engine-level Privacy Shields are fully functional on Android, Windows, and Linux versions (not inside the Web/PWA host browser sandbox).\n• GDPR, CCPA & Global Rights: DNT/GPC headers enabled; Clear Data or Panic Wipe erases all traces anytime.",
        isExpanded = expandedPolicySection == "privacy",
        onToggle = { expandedPolicySection = if (expandedPolicySection == "privacy") null else "privacy" },
        p = p
    )

    PolicyExpandableCard(
        key = "terms",
        icon = Icons.Default.Security,
        accentColor = Color(0xFFF59E0B),
        title = "Terms, Anti-Tampering & Architecture (শর্তাবলী)",
        body = "Free worldwide license for lawful personal, educational & professional use. Reverse-engineering, re-signing, or tampering with official signed APK/AAB binaries is strictly prohibited. External sites follow their own terms while OMARVIO filters ads & phishing on your device.\nSupport: omarvio@cc.cc · https://omarvio.cc.cc · @omarvio_app",
        isExpanded = expandedPolicySection == "terms",
        onToggle = { expandedPolicySection = if (expandedPolicySection == "terms") null else "terms" },
        p = p
    )
}

@Composable
internal fun PolicyExpandableCard(
    key: String,
    icon: ImageVector,
    accentColor: Color,
    title: String,
    body: String,
    isExpanded: Boolean,
    onToggle: () -> Unit,
    p: OmarvioUiPalette
) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(14.dp))
            .background(p.cardBg)
            .border(1.dp, accentColor.copy(alpha = if (isExpanded) 0.55f else 0.25f), RoundedCornerShape(14.dp))
            .clickable(onClick = onToggle)
            .padding(horizontal = 12.dp, vertical = 10.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f)) {
                Icon(icon, contentDescription = null, tint = accentColor, modifier = Modifier.size(18.dp))
                Spacer(modifier = Modifier.width(10.dp))
                Text(title, color = p.textPrimary, fontSize = 12.5.sp, fontWeight = FontWeight.SemiBold)
            }
            Icon(
                imageVector = if (isExpanded) Icons.Default.KeyboardArrowUp else Icons.Default.KeyboardArrowDown,
                contentDescription = null,
                tint = p.textMuted,
                modifier = Modifier.size(18.dp)
            )
        }
        if (isExpanded) {
            Text(
                text = body,
                color = p.textSecondary,
                fontSize = 11.5.sp,
                lineHeight = 16.sp
            )
        }
    }
}
