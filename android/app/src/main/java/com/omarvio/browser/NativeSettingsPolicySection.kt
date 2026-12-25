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
    val isBn = rememberActiveAppLocale().isBangla
    HorizontalDivider(color = p.border)
    Text(
        if (isBn) "ব্যবহার গাইড, শর্তাবলি ও ডেটা সুরক্ষা" else "GLOBAL USER GUIDE, TERMS & DATA PROTECTION",
        color = p.accentCyan,
        fontSize = 11.sp,
        fontWeight = FontWeight.Bold
    )

    var expandedPolicySection by remember { mutableStateOf<String?>("guide") }

    PolicyExpandableCard(
        key = "guide",
        icon = Icons.Default.MenuBook,
        accentColor = p.accentCyan,
        title = if (isBn) "ব্যবহার নির্দেশিকা ও সুবিধা" else "Global User Guide & Benefits",
        body = if (isBn) {
            "সারা পৃথিবীর ব্যবহারকারীদের জন্য তৈরি: ৩৮-লেয়ার প্রাইভেসি শিল্ড (L1–L28 মূল + L29–L38 উন্নত, প্রতি-সাইট কম্প্যাটিবিলিটি মোডসহ), বিজ্ঞাপন ও ট্র্যাকার ব্লক, অ্যান্টি-ফিঙ্গারপ্রিন্টিং, স্ক্রিপ্ট ব্লক, স্টোরেজ আইসোলেশন ও HTTPS-Only সুরক্ষা Android এবং Desktop অ্যাপে সরাসরি অন-ডিভাইসে কাজ করে।\n• একীভূত ডাউনলোড ফোল্ডার (Downloads/OMARVIO): অডিও, ভিডিও, PDF, ছবি ও ফাইল এক জায়গায় জমা থাকে।\n• ব্রাউজার স্যান্ডবক্সের সীমাবদ্ধতার কারণে Web/PWA ভার্সনে নেটওয়ার্ক-লেভেল শিল্ড কাজ করে না।\n• যেকোনো পেজে Share ট্যাপ করে পরিষ্কার লিংক বা QR শেয়ার করতে পারবেন।"
        } else {
            "Built for worldwide users: 38-Layer Privacy Shields (Core L1–L28 + Advanced L29–L38, including Per-Site Compatibility Mode), EasyList/Cross-Site Tracker blocking, anti-fingerprinting, script blocking, storage isolation, HTTPS-Only & mixed-content defense (passive HTTP allowed for site compatibility; active HTTP subresources blocked unless HTTPS-Only is OFF or Per-Site Compatibility Mode is enabled), and redirect defense run natively on Android APK and Windows/Linux Desktop.\n• Unified Downloads Folder (Downloads/OMARVIO): Audio, video, PDF/docs, images, offline pages (.mht), and APKs save into one clean folder with category filters.\n• Due to browser sandbox limitations, the Web/PWA version cannot perform network-level ad/tracker blocking, fingerprinting protection, or redirect tracking prevention.\n• Tap Share in any page header or menu to share cleaned links & QR codes."
        },
        isExpanded = expandedPolicySection == "guide",
        onToggle = { expandedPolicySection = if (expandedPolicySection == "guide") null else "guide" },
        p = p
    )

    PolicyExpandableCard(
        key = "privacy",
        icon = Icons.Default.PrivacyTip,
        accentColor = p.accentGreen,
        title = if (isBn) "ডেটা সুরক্ষা নীতিমালা" else "Data Protection Policy",
        body = if (isBn) {
            "জিরো-টেলিমেট্রি নিশ্চয়তা: OMARVIO GLOBAL LTD. কখনোই আপনার ব্রাউজিং হিস্ট্রি, সার্চ বা ডিভাইস আইডি সংগ্রহ, বিক্রি বা শেয়ার করে না। কোনো বিজ্ঞাপন বা গোপন অ্যাডমিন প্যানেল নেই।\n• ১০০% অন-ডিভাইস স্টোরেজ: Android ক্লাউড অটো-ব্যাকআপ বন্ধ (allowBackup=false); হিস্ট্রি, বুকমার্ক, ডাউনলোড ও বায়োমেট্রিক/পিন ভল্ট (Android Keystore AES-256-GCM) শুধু আপনার ফোনেই থাকে। QR/OCR স্ক্যানার অন-ডিভাইস ML Kit ব্যবহার করে।\n• যেকোনো সময় Clear Data বা Panic Wipe দিয়ে সব ডেটা মুছে ফেলতে পারবেন।"
        } else {
            "Zero-Telemetry Guarantee: OMARVIO GLOBAL LTD. never logs, sells, or shares browsing history, searches, or device identifiers. Zero ads, zero hidden admin panels.\n• 100% On-Device Storage: Android cloud Auto-Backup is disabled (allowBackup=false); history, bookmarks, downloads (Downloads/OMARVIO), and Biometric/PIN Vault (Android Keystore AES-256-GCM) stay strictly on your device. Camera Lens QR/OCR uses on-device ML Kit locally with zero analytics/ad-tech SDKs.\n• Layer nuance: ETag header eviction (L31) runs on Desktop Electron; TLS cert-change warning (L35) runs on Android; ML-KEM-768 PQC runs in Web/Desktop JS Vault while Android uses Keystore AES-256-GCM.\n• GDPR, CCPA & Global Rights: DNT/GPC headers enabled; Clear Data or Panic Wipe erases all traces anytime."
        },
        isExpanded = expandedPolicySection == "privacy",
        onToggle = { expandedPolicySection = if (expandedPolicySection == "privacy") null else "privacy" },
        p = p
    )

    PolicyExpandableCard(
        key = "terms",
        icon = Icons.Default.Security,
        accentColor = Color(0xFFF59E0B),
        title = if (isBn) "শর্তাবলি ও অ্যান্টি-টেম্পারিং" else "Terms, Anti-Tampering & Architecture",
        body = if (isBn) {
            "বৈধ ব্যক্তিগত, শিক্ষামূলক ও পেশাদার কাজে বিশ্বব্যাপী সম্পূর্ণ বিনামূল্যে ব্যবহারের অনুমতি রয়েছে। অফিসিয়াল সাইন করা APK/AAB বাইনারি পরিবর্তন বা রিপ্যাকেজ করা সম্পূর্ণ নিষিদ্ধ।\nঅফিসিয়াল ওয়েবসাইট: https://omarvio.pages.dev\nব্রাউজার হাব: https://omarvio-browser.pages.dev · সহায়তা: omarvio@cc.cc · @omarvio_app"
        } else {
            "Free worldwide license for lawful personal, educational & professional use. Reverse-engineering, re-signing, or tampering with official signed APK/AAB binaries is strictly prohibited. External sites follow their own terms while OMARVIO filters ads & phishing on your device.\nOMARVIO GLOBAL LTD. Official Website: https://omarvio.pages.dev\nBrowser Hub: https://omarvio-browser.pages.dev · Support: omarvio@cc.cc · @omarvio_app"
        },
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
